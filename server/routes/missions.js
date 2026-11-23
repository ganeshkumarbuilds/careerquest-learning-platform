const logError = require("../config/log-error");
const express = require("express");
const router = express.Router();

const DailyMission = require("../models/DailyMission");
const { updateProgress } = require("../progress");
const User = require("../models/User");
const auth = require("../middleware/auth");

router.get("/", auth, async (req, res) => {
  try {
    const missions = await DailyMission.list();

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ msg: "User not found" });
    const today = new Date().toISOString().slice(0, 10);
    const done = user.daily?.day === today ? user.daily.missions : [];
    res.json(missions.map(m => ({ ...m, completed: done.includes(String(m._id)) })));
  } catch (err) {
    logError("missions", err);

    res.status(500).json({
      msg: "Server Error",
    });
  }
});

router.post("/activity", auth, async (req, res) => {
  const { type, score } = req.body || {};
  if (type !== "job" && !(type === "resume" && Number.isInteger(score) && score >= 0 && score <= 100)) {
    return res.status(400).json({ msg: "Invalid activity" });
  }
  const result = await updateProgress(req.user.id, user => {
    if (type === "resume") user.resumeScore = score;
    return { type, xp: 0 };
  });
  res.json(result);
});
module.exports = router;