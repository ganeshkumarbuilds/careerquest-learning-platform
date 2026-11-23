const logError = require("../config/log-error");
const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const User = require("../models/User");

router.get("/check", auth, async (req, res) => {
  try {
    const fields = ["_id", "name", "career", "xp", "level", "badges", "quizzesPassed",
      "completedTasks", "completedLectures", "interviewScore"];
    const user = await User.findById(req.user.id, fields);
    if (!user) return res.status(404).json({ msg: "User not found" });
    const watched = new Set([...user.completedLectures,
      ...user.completedTasks.filter(t => t.startsWith("Lecture-")).map(t => t.slice(8))]);

    const eligible =
      user.level >= 7 &&
      user.quizzesPassed.length >= 7 &&
      watched.size >= 5 &&
      user.interviewScore > 0;

    let certificate = user.certificates.find(c => c.career === user.career);
    if (eligible && !certificate) {
      certificate = await User.issueCertificate(user._id, user.career);
    }

    res.json({
      issuedAt: certificate?.issuedAt,
      eligible,
      user,
    });
  } catch (err) {
    logError("certificate", err);

    res.status(500).json({
      msg: "Server Error",
    });
  }
});

module.exports = router;