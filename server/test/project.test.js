const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { once } = require("node:events");
const { spawn, spawnSync } = require("node:child_process");
const path = require("node:path");
const db = require("../config/db");
const testDatabase = require("../test-support/database");
const { jsPDF } = require("jspdf");
const Mission = require("../models/DailyMission");
const Internship = require("../models/Internship");
const Job = require("../models/Job");
const quizzes = require("../src/main/resources/catalog/quiz.json");

let closeDatabase, api, provider, url, token, userId;
let aiReply = "";
let providerStatus = 200;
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
  closeDatabase = await testDatabase();
  provider = http.createServer((req, res) => {
    if (req.method !== "POST" || req.url !== "/api/v1/chat/completions" ||
        req.headers.authorization !== "Bearer integration-test-key") {
      res.writeHead(400).end();
      return;
    }
    res.writeHead(providerStatus, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: aiReply } }] }));
  }).listen(0, "127.0.0.1");
  await once(provider, "listening");
  process.env.CLIENT_ORIGINS = "";
  process.env.JWT_SECRET = "integration-test-secret";
  process.env.OPENROUTER_API_KEY = "integration-test-key";
  process.env.OPENROUTER_BASE_URL = "http://127.0.0.1:" + provider.address().port + "/api/v1";
  const schema = (await db.query("SELECT current_schema() AS name")).rows[0].name;
  assert.match(schema, /^test_[a-f0-9]{24}$/);
  const target = new URL(process.env.TEST_DATABASE_URL);
  target.searchParams.set("currentSchema", schema);
  // Windows may resolve java to a launcher shim. Own the JVM process itself
  // so teardown also closes its pipes and PostgreSQL connections.
  const settings = spawnSync("java", ["-XshowSettings:properties", "-version"], { encoding: "utf8" });
  const javaHome = settings.stderr?.match(/^\s*java\.home = (.+)$/m)?.[1].trim();
  assert.ok(javaHome, "Java runtime is required");
  const java = path.join(javaHome, "bin", process.platform === "win32" ? "java.exe" : "java");
  api = spawn(java, ["-jar", path.join(__dirname, "../target/careerquest-1.0.0.jar")], {
    env: { ...process.env, DATABASE_URL: target.href, PORT: "0", SERVER_ADDRESS: "127.0.0.1" },
    windowsHide: true, stdio: ["ignore", "pipe", "inherit"],
  });
  url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Java API startup timed out")), 60000);
    let output = "";
    api.stdout.on("data", chunk => {
      output = (output + chunk).slice(-8192);
      const match = output.match(/Tomcat started on port (\d+)/);
      if (match) { clearTimeout(timer); resolve("http://127.0.0.1:" + match[1]); }
    });
    api.once("error", error => { clearTimeout(timer); reject(error); });
    api.once("exit", code => { clearTimeout(timer); reject(Error("Java API exited: " + code)); });
  });
  const result = await request("/auth/register", {
    name: "Test Learner", email: "learner@example.test", password: "test-password",
    career: "AI/ML Engineer",
  });
  assert.equal(result.status, 201);
  token = result.data.token;
  userId = result.data.user.id;
});

after(async () => {
  if (api && api.exitCode === null && api.pid) {
    const stopped = once(api, "exit");
    api.kill();
    await stopped;
  }
  if (provider) await new Promise(resolve => {
    provider.close(resolve);
    provider.closeAllConnections();
  });
  if (closeDatabase) await closeDatabase();
});

test("registration preflight accepts both Vercel origins and rejects unrelated sites", async () => {
  for (const origin of ["https://careerquest-frontend.vercel.app",
    "https://careerquest-frontend-lxg628x04-ganesh-projects2.vercel.app", "https://unrelated.vercel.app"]) {
    const response = await fetch(url + "/api/auth/register", {
      method: "OPTIONS",
      headers: { Origin: origin, "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization,content-type" },
    });
    if (origin === "https://unrelated.vercel.app") {
      assert.equal(response.status, 403);
      assert.equal(response.headers.get("access-control-allow-origin"), null);
    } else {
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("access-control-allow-origin"), origin);
      assert.match(response.headers.get("access-control-allow-headers"), /authorization/i);
      assert.match(response.headers.get("access-control-allow-headers"), /content-type/i);
    }
  }
});

test("registration validates required fields, email, career and bcrypt byte limit", async () => {
  const valid = { name: "Example", email: "example@college.test", password: "test-password" };
  for (const fields of [{ name: "" }, { email: "invalid" }, { password: "" },
    { career: "unknown" }, { password: "a".repeat(73) }]) {
    assert.equal((await request("/auth/register", { ...valid, ...fields })).status, 400);
  }
  assert.equal((await request("/auth/login", valid)).status, 400);
});

test("login, validation, protected dashboard and leaderboard", async () => {
  assert.equal((await (await fetch(url + "/")).json()).success, true);
  assert.equal((await request("/auth/login", {})).status, 400);
  assert.equal((await request("/auth/login", { email: "learner@example.test", password: "incorrect" })).status, 400);
  assert.equal((await request("/auth/register", {
    name: "Duplicate", email: "learner@example.test", password: "different",
  })).status, 400);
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
  assert.equal((await request("/xp/complete", { topic })).data.earned, 0);
  const duplicate = (await request("/xp/dashboard")).data;
  assert.deepEqual(duplicate, user);
});

test("simultaneous roadmap tasks retain both awards and reject locked tasks", async () => {
  const beforeXP = (await request("/xp/dashboard")).data.xp;
  const results = await Promise.all([0, 1].map(i => request("/xp/complete-task", { taskKey: "level-0-task-" + i })));
  assert.ok(results.every(r => r.status === 200));
  assert.equal((await request("/xp/dashboard")).data.xp, beforeXP + 160);
  assert.equal((await request("/xp/complete-task", { taskKey: "level-6-task-0" })).status, 400);
});

test("concurrent submissions of the same roadmap task award exactly once", async () => {
  const path = "/xp/complete-task";
  const taskKey = "level-0-task-3";
  const before = (await request("/xp/dashboard")).data;
  const results = await Promise.all(Array.from({ length: 4 }, () => request(path, { taskKey })));
  const successes = results.filter(r => r.status === 200);
  assert.equal(successes.length, 1);
  assert.equal(successes[0].data.earned, 80);
  for (const rejection of results.filter(r => r.status !== 200)) {
    assert.deepEqual(rejection, { status: 400, data: { msg: "Task already completed" } });
  }
  const after = (await request("/xp/dashboard")).data;
  assert.deepEqual(after.completedTasks, successes[0].data.completedTasks);
  assert.equal(after.completedTasks.filter(key => key === taskKey).length, 1);
  assert.equal(after.xp, before.xp + 80);
  assert.deepEqual(await request(path, { taskKey: "unknown" }), { status: 400, data: { msg: "Invalid task" } });
  assert.deepEqual((await request("/xp/dashboard")).data, after);
});

test("invalid registration career types and malformed JSON receive safe validation errors", async () => {
  for (const career of [["AI/ML Engineer"], { toString: null }]) {
    const result = await request("/auth/register", { name: "Invalid", email: "invalid@example.test", password: "test", career });
    assert.equal(result.status, 400);
  }
  const response = await fetch(url + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: '{"password": invalid}',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { msg: "Invalid JSON body" });
});

test("server grades quizzes, pays once, and ignores supplied scores", async () => {
  const quiz = quizzes[0];
  const path = "/quiz/submit";
  const payload = { quizKey: "quiz-level-1", answers: quiz.questions.map(q => q.answer) };
  const bank = (await request("/quiz")).data;
  assert.equal(bank.length, 7);
  assert.deepEqual(Object.keys(bank[0].questions[0]).sort(), ["options", "q"]);
  assert.equal((await request(path, { quizKey: payload.quizKey, score: 3 })).status, 400);
  assert.equal((await request(path, payload)).data.earned, 150);
  assert.equal((await request(path, payload)).data.earned, 0);
});

test("provider throttling returns an actionable error", async () => {
  providerStatus = 429;
  try {
    const result = await request("/ai/career-advice", { message: "Practice tips" });
    assert.equal(result.status, 429);
    assert.match(result.data.msg, /try again later/i);
  } finally {
    providerStatus = 200;
  }
});

test("AI feedback, generated quizzes and interview scores survive a dashboard reload", async () => {
  aiReply = "Relevant experience";
  assert.equal((await request("/ai/resume-review", { resumeText: "Sample resume" })).data.review, aiReply);
  aiReply = "Start by building a small portfolio.";
  assert.equal((await request("/ai/career-advice", { message: "Where should I start?" })).data.reply, aiReply);
  const questions = Array.from({ length: 5 }, (_, i) => ({ question: "Q" + i, options: ["A", "B"], answer: "B" }));
  aiReply = JSON.stringify(questions);
  const quiz = (await request("/ai/generate-quiz", { topic: "Test" })).data;
  assert.equal(quiz.questions.length, 5);
  assert.equal(require("jsonwebtoken").decode(quiz.ticket).answers, undefined);
  assert.equal((await request("/ai/submit-quiz", { ticket: quiz.ticket, answers: Array(5).fill(2) })).status, 400);
  assert.equal((await request("/ai/submit-quiz", { ticket: quiz.ticket, answers: Array(5).fill(0) })).data.score, 0);
  assert.equal((await request("/ai/submit-quiz", { ticket: quiz.ticket, answers: Array(5).fill(1) })).data.score, 5);
  aiReply = "Explain the bias-variance tradeoff.";
  const { question } = (await request("/ai/interview-question", { domain: "ML" })).data;
  aiReply = "**Score:** 8/10";
  const answer = { domain: "ML", question, answer: "Example answer" };
  assert.equal((await request("/ai/evaluate-answer", answer)).data.earned, 75);
  const first = (await request("/xp/dashboard")).data;
  assert.equal((await request("/ai/evaluate-answer", answer)).data.earned, 0);
  assert.deepEqual((await request("/xp/dashboard")).data, first);
  aiReply = "Score: 9/10";
  assert.equal((await request("/ai/evaluate-answer", answer)).data.earned, 0);
  const improved = (await request("/xp/dashboard")).data;
  assert.equal(improved.interviewScore, 9);
  assert.equal(improved.__v, first.__v + 1);
  assert.equal(improved.xp, first.xp);
});

test("career recommendations, daily missions and internship awards", async () => {
  await Mission.upsert({ title: "Explore Jobs", missionType: "job", xpReward: 15 });
  const role = { career: "AI/ML Engineer", title: "ML", company: "Example", applyLink: "https://example.test" };
  await Job.upsert(role);
  const internship = await Internship.upsert(role);
  assert.equal((await request("/jobs")).data.length, 1);
  assert.equal((await request("/internships")).data.length, 1);
  const daily = await Promise.all(Array.from({ length: 4 }, () => request("/missions/activity", { type: "job" })));
  assert.deepEqual(daily.map(r => r.data.earned).sort((a,b) => a-b), [0,0,0,65]);
  assert.equal((await request("/missions")).data[0].completed, true);
  assert.equal((await request("/xp/apply-internship", { internshipId: internship._id })).data.earned, 50);
  assert.equal((await request("/xp/apply-internship", { internshipId: internship._id })).status, 400);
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
  const initial = await request("/certificate/check");
  assert.equal(initial.status, 200);
  assert.equal(initial.data.eligible, false);
  assert.equal(await db.models().certificates.count({ where: { user_id: userId } }), 0);
  await db.query(`UPDATE users SET level = 7, "interviewScore" = 8, "quizzesPassed" = $2,
    "completedLectures" = '{}', "completedTasks" = $3 WHERE _id = $1`,
    [userId, quizzes.map(q => "quiz-level-" + q.level), Array.from({ length: 5 }, (_, i) => "Lecture-" + i)]);
  const checks = await Promise.all(Array.from({ length: 4 }, () => request("/certificate/check")));
  assert.ok(checks.every(r => r.status === 200 && r.data.issuedAt === checks[0].data.issuedAt));
  assert.equal(await db.models().certificates.count({ where: { user_id: userId } }), 1);
  const { data } = checks[0];
  assert.equal(data.eligible, true);
  assert.ok(data.issuedAt);
  assert.equal(data.user.email, undefined);
  assert.equal((await request("/certificate/check")).data.issuedAt, data.issuedAt);
  assert.equal(data.user.password, undefined);
});

test("catalog upserts preserve IDs, ordering, and API field shapes", async () => {
  const role = { career: "AI/ML Engineer", title: "Zeta", company: "Other", applyLink: "https://example.test" };
  for (const [model, route] of [[Job, "/jobs"], [Internship, "/internships"]]) {
    const first = await model.upsert(role);
    await model.upsert({ ...role, title: "Alpha" });
    const updated = await model.upsert({ ...role, location: "Onsite" });
    assert.equal(updated._id, first._id);
    const listings = (await request(route)).data.filter(item => item.company === role.company);
    assert.deepEqual(listings.map(item => item.title), ["Zeta", "Alpha"]);
    assert.equal(listings[0].location, "Onsite");
    assert.equal(listings[0].insertion_order, undefined);
  }
  const m = await Mission.upsert({ title: "Zeta", missionType: "quiz", xpReward: 10 });
  await Mission.upsert({ title: "Alpha", missionType: "roadmap", xpReward: 10 });
  assert.equal((await Mission.upsert({ title: "Zeta", missionType: "quiz", xpReward: 20 }))._id, m._id);
  assert.deepEqual((await request("/missions")).data.map(item => item.title), ["Explore Jobs", "Zeta", "Alpha"]);
});

test("leaderboard ties follow registration order; certificate history follows issuance order", async () => {
  const users = db.models().users;
  for (const [name, id] of [["First","ffffffffffffffffffffffff"], ["Second","000000000000000000000000"]]) {
    await users.create({ _id: id, name, email: name + "@example.test", password: "test-hash", xp: 9999 });
  }
  const ranking = (await request("/auth/leaderboard")).data;
  assert.deepEqual(ranking.slice(0,2).map(u => u.name), ["First", "Second"]);
  assert.deepEqual(Object.keys(ranking[0]).sort(), ["_id", "career", "level", "name", "xp"]);
  await db.models().certificates.create({ user_id: userId, career: "Another track", issuedAt: new Date("2020-01-01") });
  const user = (await request("/xp/dashboard")).data;
  assert.deepEqual(user.certificates.map(c => c.career), ["AI/ML Engineer", "Another track"]);
  assert.deepEqual(Object.keys(user.certificates[0]).sort(), ["_id", "career", "issuedAt"]);
});

test("reward validation failure rolls back and leaves the user profile unchanged", async () => {
  const before = (await request("/xp/dashboard")).data;
  assert.equal((await request("/xp/apply-internship", { internshipId: ["000000000000000000000000"] })).status, 400);
  assert.equal((await request("/xp/complete", { topic: "Lecture-not-in-the-catalog" })).status, 400);
  assert.deepEqual((await request("/xp/dashboard")).data, before);
});

test("concurrent registration retains one bcrypt account and rejected tokens cannot read progress", async () => {
  const form = { name: "Parallel", email: "parallel@example.test", password: "test-password" };
  const attempts = await Promise.all([request("/auth/register", form), request("/auth/register", form)]);
  assert.deepEqual(attempts.map(r => r.status).sort(), [201, 400]);
  const user = await db.models().users.findOne({ where: { email: form.email } });
  assert.ok(await require("bcryptjs").compare(form.password, user.password));
  const jwt = require("jsonwebtoken");
  const legacyToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
  assert.equal((await request("/xp/dashboard", undefined, legacyToken)).status, 200);
  const legacyPassword = await require("bcryptjs").hash("legacy-password", 10);
  await db.query("UPDATE users SET password = $1 WHERE _id = $2", [legacyPassword, user._id]);
  assert.equal((await request("/auth/login", { email: form.email, password: "legacy-password" })).status, 200);
  for (const token of [
    jwt.sign({ id: user._id }, "incorrect-key"),
    jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: -1 }),
    jwt.sign({ id: user._id, aud: "ai-quiz" }, process.env.JWT_SECRET),
  ]) {
    assert.equal((await request("/xp/dashboard", undefined, token)).status, 401);
  }
});
