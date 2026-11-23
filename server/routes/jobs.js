const logError = require("../config/log-error");
const express = require("express");
const router = express.Router();

const Job = require("../models/Job");
const auth = require("../middleware/auth");

// Get jobs based on user career
router.get("/", auth, async (req, res) => {
  try {
    const User = require("../models/User");

    const user = await User.findById(req.user.id);

    if (!user) return res.status(404).json({ msg: "User not found" });
    const jobs = await Job.forCareer(user.career);

    res.json(jobs);
  } catch (err) {
    logError("jobs", err);
    res.status(500).json({
      msg: "Server Error",
    });
  }
});

module.exports = router;
