const logError = require("../config/log-error");
const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { register, login } = require('../controllers/authController');

router.post('/register', register);
router.post('/login', login);

router.get('/leaderboard', async (req, res) => {
  try {

    const users = await User.leaderboard();


    res.json(users);
  } catch (err) {
    logError("auth", err);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;