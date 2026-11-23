const logError = require("../config/log-error");
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

exports.register = async (req, res) => {
  try {
    const { name, email, password, career } = req.body || {};
    if (![name, email, password].every(value => typeof value === "string" && value.trim()) ||
        (career !== undefined && (typeof career !== "string" || !Object.hasOwn(require("../data/roadmap"), career)))) {
      return res.status(400).json({ msg: "Please complete all required fields" });
    }

    const existingUser = await User.findByEmail(email);

    if (existingUser) {
      return res.status(400).json({
        msg: "User already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      career,
    });

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        career: user.career,
        xp: user.xp,
        level: user.level,
      },
    });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") return res.status(400).json({ msg: "User already exists" });
    logError("authController", error);

    res.status(500).json({
      msg: "Server error",
    });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (![email, password].every(value => typeof value === "string" && value.trim())) {
      return res.status(400).json({ msg: "Please complete all required fields" });
    }

    const user = await User.findByEmail(email);

    if (!user) {
      return res.status(400).json({
        msg: "Invalid credentials",
      });
    }

    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      return res.status(400).json({
        msg: "Invalid credentials",
      });
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        career: user.career,
        xp: user.xp,
        level: user.level,
        streak: user.streak,
        badges: user.badges,
      },
    });
  } catch (error) {
    logError("authController", error);

    res.status(500).json({
      msg: "Server error",
    });
  }
};
