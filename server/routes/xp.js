const router = require("express").Router();
const User = require("../models/User");
const Roadmap = require("../models/Roadmap");
const Internship = require("../models/Internship");
const levels = require("../data/roadmap");
const auth = require("../middleware/auth");
const { updateProgress } = require("../progress");

router.use(auth);
router.get("/dashboard", async (req, res) => {
  const user = await User.findById(req.user.id).select("-password");
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user);
});

function invalid(message) {
  throw Object.assign(new Error(message), { status: 400 });
}

router.post("/complete", async (req, res) => {
  const { topic } = req.body || {};
  const result = await updateProgress(req.user.id, async user => {
    if (typeof topic !== "string" || !topic.startsWith("Lecture-")) invalid("Invalid lecture");
    const title = topic.slice(8);
    if (!user.completedTasks.includes(topic)) {
      const saved = await Roadmap.findOne({ career: user.career });
      const exists = saved?.topics?.length ? saved.topics.some(t => t.title === title)
        : levels[user.career]?.some(level => level.resources.some(r => r.title === title));
      if (!exists) invalid("Unknown lecture");
      user.completedTasks.push(topic);
      user.completedLectures.addToSet(title);
      return { type: "lecture", xp: 10 };
    }
    user.completedLectures.addToSet(title);
  });
  res.json({ success: true, ...result });
});

router.post("/complete-task", async (req, res) => {
  const { taskKey } = req.body || {};
  const match = typeof taskKey === "string" && /^level-(\d)-task-(\d)$/.exec(taskKey);
  if (!match) invalid("Invalid task");
  const result = await updateProgress(req.user.id, user => {
    const level = levels[user.career]?.[match[1]];
    if (!level?.tasks[match[2]] || user.xp < level.xp) invalid("Task unavailable");
    if (user.completedTasks.includes(taskKey)) invalid("Task already completed");
    user.completedTasks.push(taskKey);
    return { type: "roadmap", xp: 80 };
  });
  res.json({ success: true, ...result });
});

router.post("/apply-internship", async (req, res) => {
  const { internshipId } = req.body || {};
  if (!/^[a-f0-9]{24}$/i.test(internshipId)) invalid("Invalid internship");
  const result = await updateProgress(req.user.id, async user => {
    if (!await Internship.exists({ _id: internshipId, career: user.career })) invalid("Unknown internship");
    const key = `internship-${internshipId}`;
    if (user.completedTasks.includes(key)) invalid("Already rewarded");
    user.completedTasks.push(key);
    return { type: "internship", xp: 50 };
  });
  res.json({ success: true, ...result });
});

module.exports = router;
