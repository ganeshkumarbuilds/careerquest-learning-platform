const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { once } = require("node:events");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { jsPDF } = require("jspdf");
const User = require("../models/User");
const Mission = require("../models/DailyMission");
const Internship = require("../models/Internship");
const Job = require("../models/Job");
const quizzes = require("../data/quiz");
const { recordActivity } = require("../progress");

let mongo, api, provider, url, token, userId;
let aiReply = "";
async function request(path, body, session = token) {
  const response = await fetch(url + "/api" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(session && { Authorization: "Bearer " + session }),
      ...(body && !(body instanceof FormData) && { "Content-Type": "application/json" }),
    },
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

before(async () => {
  mongo = await MongoMemoryServer.create({
    binary: { downloadDir: require("node:path").resolve(__dirname, "../node_modules/.cache/mongodb-memory-server") },
  });
  await mongoose.connect(mongo.getUri());
  provider = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: aiReply } }] }));
  }).listen(0, "127.0.0.1");
  await once(provider, "listening");
  process.env.JWT_SECRET = "integration-test-secret";
  process.env.GROQ_API_KEY = "integration-test-key";
  process.env.GROQ_BASE_URL = "http://127.0.0.1:" + provider.address().port;
  api = require("../server").listen(0, "127.0.0.1");
  await once(api, "listening");
  url = "http://127.0.0.1:" + api.address().port;
  const result = await request("/auth/register", {
    name: "Test Learner", email: "learner@example.test", password: "test-password",
    career: "AI/ML Engineer",
  });
  assert.equal(result.status, 201);
  token = result.data.token;
  userId = result.data.user.id;
});

after(async () => {
  for (const server of [api, provider]) {
    if (server) await new Promise(resolve => server.close(resolve));
  }
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test("login, validation, protected dashboard and leaderboard", async () => {
  assert.equal((await request("/auth/login", {})).status, 400);
  assert.equal((await request("/xp/dashboard", undefined, "")).status, 401);
  const login = await request("/auth/login", { email: "learner@example.test", password: "test-password" });
  assert.ok(login.data.token);
  assert.equal((await request("/xp/dashboard")).data.password, undefined);
  assert.equal((await request("/auth/leaderboard")).data[0].name, "Test Learner");
});

test("career containing a slash has lectures on a fresh installation; duplicate clicks earn XP once", async () => {
  const response = await request("/roadmaps/AI%2FML%20Engineer");
  assert.equal(response.data.levels.length, 7);
  const topic = "Lecture-" + response.data.roadmap.topics[0].title;
  const results = await Promise.all([request("/xp/complete", { topic }), request("/xp/complete", { topic })]);
  assert.deepEqual(results.map(r => r.data.earned).sort((a,b) => a-b), [0, 10]);
  const user = (await request("/xp/dashboard")).data;
  assert.equal(user.completedLectures.length, 1);
  assert.equal(user.streak, 1);
});

test("simultaneous roadmap tasks retain both awards and reject locked tasks", async () => {
  const beforeXP = (await request("/xp/dashboard")).data.xp;
  const results = await Promise.all([0, 1].map(i => request("/xp/complete-task", { taskKey: "level-0-task-" + i })));
  assert.ok(results.every(r => r.status === 200));
  assert.equal((await request("/xp/dashboard")).data.xp, beforeXP + 160);
  assert.equal((await request("/xp/complete-task", { taskKey: "level-6-task-0" })).status, 400);
});

test("server grades quizzes, pays once, and ignores supplied scores", async () => {
  const quiz = quizzes[0];
  const path = "/quiz/submit";
  const payload = { quizKey: "quiz-level-1", answers: quiz.questions.map(q => q.answer) };
  assert.equal((await request("/quiz")).data.length, 7);
  assert.equal((await request(path, { quizKey: payload.quizKey, score: 3 })).status, 400);
  assert.equal((await request(path, payload)).data.earned, 150);
  assert.equal((await request(path, payload)).data.earned, 0);
});

test("AI feedback, generated quizzes and interview scores survive a dashboard reload", async () => {
  aiReply = "Start by building a small portfolio.";
  assert.equal((await request("/ai/career-advice", { message: "Where should I start?" })).data.reply, aiReply);
  const questions = Array.from({ length: 5 }, (_, i) => ({ question: "Q" + i, options: ["A", "B"], answer: "B" }));
  aiReply = JSON.stringify(questions);
  const quiz = (await request("/ai/generate-quiz", { topic: "Test" })).data;
  assert.equal(quiz.questions.length, 5);
  assert.equal((await request("/ai/submit-quiz", { ticket: quiz.ticket, answers: Array(5).fill(1) })).data.score, 5);
  aiReply = "Explain the bias-variance tradeoff.";
  const { question } = (await request("/ai/interview-question", { domain: "ML" })).data;
  aiReply = "**Score:** 8/10";
  const answer = { domain: "ML", question, answer: "Example answer" };
  assert.equal((await request("/ai/evaluate-answer", answer)).data.earned, 75);
  assert.equal((await request("/ai/evaluate-answer", answer)).data.earned, 0);
  assert.equal((await request("/xp/dashboard")).data.interviewScore, 8);
});

test("career recommendations, daily missions and internship awards", async () => {
  await Mission.create({ title: "Explore Jobs", missionType: "job", xpReward: 15 });
  const role = { career: "AI/ML Engineer", title: "ML", company: "Example", applyLink: "https://example.test" };
  await Job.create(role);
  const internship = await Internship.create(role);
  assert.equal((await request("/jobs")).data.length, 1);
  assert.equal((await request("/internships")).data.length, 1);
  assert.equal((await request("/missions/activity", { type: "job" })).data.earned, 65);
  assert.equal((await request("/missions/activity", { type: "job" })).data.earned, 0);
  assert.equal((await request("/missions")).data[0].completed, true);
  assert.equal((await request("/xp/apply-internship", { internshipId: internship.id })).data.earned, 50);
  assert.equal((await request("/xp/apply-internship", { internshipId: internship.id })).status, 400);
});

test("extracts PDF and DOCX text and rejects unreadable files", async () => {
  const pdf = new jsPDF();
  pdf.text("Engineering resume", 10, 10);
  const upload = new FormData();
  upload.append("resume", new Blob([pdf.output("arraybuffer")]), "resume.pdf");
  assert.match((await request("/resume/extract", upload)).data.text, /Engineering resume/);
  const docx = require("node:fs").readFileSync(require("node:path").join(__dirname, "fixtures/resume.docx"));
  const word = new FormData();
  word.append("resume", new Blob([docx]), "resume.docx");
  assert.match((await request("/resume/extract", word)).data.text, /Engineering resume/);
  const broken = new FormData();
  broken.append("resume", new Blob(["broken"]), "resume.docx");
  assert.equal((await request("/resume/extract", broken)).status, 422);
});

test("certificate recognizes legacy lecture keys and excludes credentials", async () => {
  await User.updateOne({ _id: userId }, { $set: { level: 7, interviewScore: 8,
    quizzesPassed: quizzes.map(q => "quiz-level-" + q.level),
    completedLectures: [], completedTasks: Array.from({ length: 5 }, (_, i) => "Lecture-" + i) } });
  const { data } = await request("/certificate/check");
  assert.equal(data.eligible, true);
  assert.ok(data.issuedAt);
  assert.equal((await request("/certificate/check")).data.issuedAt, data.issuedAt);
  assert.equal(data.user.password, undefined);
});

test("streak and daily rewards reset on UTC calendar boundaries", () => {
  const user = new User({ name: "Reader", lastActiveDate: new Date("2026-01-01T23:59:00Z"), streak: 3 });
  const missions = [{ _id: "q", missionType: "quiz", xpReward: 50 }];
  const nextDay = new Date("2026-01-02T00:01:00Z");
  assert.equal(recordActivity(user, "quiz", 150, missions, nextDay), 250);
  assert.equal(user.streak, 4);
  assert.equal(recordActivity(user, "quiz", 0, missions, nextDay), 0);
  assert.equal(recordActivity(user, "quiz", 0, missions, new Date("2026-01-05T00:01:00Z")), 100);
  assert.equal(user.streak, 1);
});
