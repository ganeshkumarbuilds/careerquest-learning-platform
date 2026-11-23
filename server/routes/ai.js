const logError = require("../config/log-error");
const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const User = require("../models/User");

const Groq = require("groq-sdk");

const jwt = require("jsonwebtoken");
const { createHash, createHmac, randomUUID } = require("node:crypto");
const { updateProgress } = require("../progress");
const groq = process.env.GROQ_API_KEY ? new Groq({ apiKey: process.env.GROQ_API_KEY }) : null;
function quizAnswerTag(nonce, question, choice) {
  return createHmac("sha256", process.env.JWT_SECRET)
    .update(JSON.stringify(["ai-quiz-answer", nonce, question, choice])).digest("hex");
}
router.use(auth);
router.use((req, res, next) => {
  if (!groq) return res.status(503).json({ msg: "AI service is unavailable" });
  next();
});

// =========================
// Career Advisor
// =========================
router.post("/career-advice", async (req, res) => {
  try {
    const { message } = req.body || {};
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ msg: "Please complete all fields" });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ msg: "User not found" });

    const completion = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: `You are an expert career mentor for ${user.career}. Give practical placement-focused advice.`,
        },
        {
          role: "user",
          content: message,
        },
      ],
      model: "llama-3.3-70b-versatile",
    });

    await updateProgress(req.user.id, () => ({ type: "advisor", xp: 0 }));
    res.json({
      reply: completion.choices[0].message.content,
    });
  } catch (err) {
    logError("ai", err);
    res.status(500).json({
      msg: "AI Error",
    });
  }
});

router.post("/generate-quiz", async (req, res) => {
  try {
    const { topic } = req.body || {};
    if (typeof topic !== "string" || !topic.trim()) {
      return res.status(400).json({ msg: "Please complete all fields" });
    }

    const completion = await groq.chat.completions.create({
      messages: [
        {
          role: "user",
          content: `
Generate exactly 5 MCQ questions on ${topic}.

Return ONLY valid JSON.

Example:

[
 {
   "question":"What is React?",
   "options":["Library","Database","OS","Compiler"],
   "answer":"Library"
 }
]
`,
        },
      ],
      model: "llama-3.3-70b-versatile",
    });

    const content =
      completion.choices[0].message.content;

    const questions = JSON.parse(content.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""));

    if (!Array.isArray(questions) || questions.length !== 5 || !questions.every(q =>
      typeof q?.question === "string" && Array.isArray(q.options) && q.options.length >= 2 &&
      q.options.every(o => typeof o === "string") && q.options.includes(q.answer))) {
      throw new Error("Invalid generated quiz");
    }
    // A signed JWT is readable by the learner. Keep the grading key opaque.
    const nonce = randomUUID();
    const ticket = jwt.sign({ sub: req.user.id, nonce, sizes: questions.map(q => q.options.length),
      tags: questions.map((q, i) => quizAnswerTag(nonce, i, q.options.indexOf(q.answer))) },
      process.env.JWT_SECRET, { audience: "ai-quiz", expiresIn: "2h" });
    res.json({
      ticket, questions: questions.map(({ question, options }) => ({ question, options })),
    });
  } catch (err) {
    logError("ai", err);

    res.status(500).json({
      msg: "Quiz Generation Failed",
    });
  }
});

router.post("/resume-review", async (req, res) => {
  try {
    const { resumeText } = req.body || {};
    if (typeof resumeText !== "string" || !resumeText.trim()) {
      return res.status(400).json({ msg: "Please complete all fields" });
    }

    const completion = await groq.chat.completions.create({
      messages: [
        {
          role: "user",
          content: `Review this resume.

Give:
1. ATS Score out of 100
2. Strengths
3. Weaknesses
4. Suggestions for improvement

Resume:

${resumeText}`,
        },
      ],
      model: "llama-3.3-70b-versatile",
    });

    res.json({
      review: completion.choices[0].message.content,
    });
  } catch (err) {
    logError("ai", err);
    res.status(500).json({
      msg: "Resume Review Failed",
    });
  }
});

router.post("/interview-question", async (req, res) => {
  try {
    const { domain } = req.body || {};
    if (typeof domain !== "string" || !domain.trim()) {
      return res.status(400).json({ msg: "Please complete all fields" });
    }

    const completion = await groq.chat.completions.create({
      messages: [
        {
          role: "user",
          content: `Generate ONE technical interview question for ${domain}. Return only the question.`,
        },
      ],
      model: "llama-3.3-70b-versatile",
    });

    res.json({
      question: completion.choices[0].message.content,
    });
  } catch (err) {
    logError("ai", err);
    res.status(500).json({
      msg: "Question generation failed",
    });
  }
});

router.post("/evaluate-answer", async (req, res) => {
  try {
    const { domain, question, answer } = req.body || {};
    if (![domain, question, answer].every(value => typeof value === "string" && value.trim())) {
      return res.status(400).json({ msg: "Please complete all fields" });
    }

    const completion = await groq.chat.completions.create({
      messages: [
        {
          role: "user",
          content: `
You are a senior technical interviewer.

Domain:
${domain}

Question:
${question}

Candidate Answer:
${answer}

Evaluate the answer.

Return:

Score: X/10

Strengths:
- ...

Weaknesses:
- ...

Suggestions:
- ...
`,
        },
      ],
      model: "llama-3.3-70b-versatile",
    });

    const feedback =
      completion.choices[0].message.content;

    const match = feedback.match(/score[^\d\n]*(10|[0-9])(?:\.\d+)?\s*\/\s*10/i);
    if (!match) throw new Error("Missing interview score");
    const score = Number(match[1]);
    const key = "interview-" + createHash("sha256").update(question.trim()).digest("hex");
    const result = await updateProgress(req.user.id, user => {
      user.interviewScore = Math.max(user.interviewScore, score);
      if (user.completedTasks.includes(key)) return;
      user.completedTasks.push(key);
      const xp = score >= 9 ? 100 : score >= 7 ? 75 : score >= 5 ? 50 : 20;
      return { type: "interview", xp };
    });

    res.json({
      score, earned: result.earned,
      feedback,
    });
  } catch (err) {
    logError("ai", err);
    res.status(500).json({
      msg: "Evaluation failed",
    });
  }
});

router.post("/submit-quiz", async (req, res) => {
  const { ticket, answers } = req.body || {};
  let quiz;
  try {
    quiz = jwt.verify(ticket, process.env.JWT_SECRET, { audience: "ai-quiz", subject: req.user.id });
  } catch {
    return res.status(400).json({ msg: "Generate a new quiz and retry" });
  }
  // Tickets issued before the format change are valid until their original expiry.
  const key = quiz.tags || quiz.answers;
  if (!Array.isArray(answers) || !Array.isArray(key) || answers.length !== key.length ||
      !answers.every((answer, i) => Number.isInteger(answer) && answer >= 0 && (!quiz.sizes || answer < quiz.sizes[i]))) {
    return res.status(400).json({ msg: "Complete all questions" });
  }
  const score = key.filter((expected, i) =>
    expected === (quiz.tags ? quizAnswerTag(quiz.nonce, i, answers[i]) : answers[i])).length;
  if (score >= 3) await updateProgress(req.user.id, () => ({ type: "quiz", xp: 0 }));
  res.json({ score });
});

module.exports = router;
