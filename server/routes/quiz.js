const router = require("express").Router();
const auth = require("../middleware/auth");
const quizzes = require("../data/quiz");
const { updateProgress } = require("../progress");

router.use(auth);
router.get("/", (req, res) => res.json(quizzes.map(quiz => ({
  ...quiz, questions: quiz.questions.map(({ q, options }) => ({ q, options })),
}))));

router.post("/submit", async (req, res) => {
  const { quizKey, answers } = req.body || {};
  const quiz = quizzes.find(q => quizKey === `quiz-level-${q.level}`);
  if (!quiz || !Array.isArray(answers) || answers.length !== quiz.questions.length ||
      !answers.every((a, i) => Number.isInteger(a) && a >= 0 && a < quiz.questions[i].options.length)) {
    return res.status(400).json({ msg: "Submit one answer for each question" });
  }
  const correct = quiz.questions.map(q => q.answer);
  const score = correct.filter((answer, i) => answers[i] === answer).length;
  const passed = score >= 2;
  const progress = passed && await updateProgress(req.user.id, user => {
    if (user.quizzesPassed.includes(quizKey)) return;
    user.quizzesPassed.push(quizKey);
    return { type: "quiz", xp: 150 };
  });
  res.json({ passed, score, correct, earned: progress?.earned || 0 });
});
module.exports = router;
