const logError = require("./config/log-error");
if (require.main === module) require("dotenv").config();

const express = require("express");
const cors = require("cors");
const db = require("./config/db");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/resume", require("./routes/resume"));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/xp", require("./routes/xp"));
app.use("/api/quiz", require("./routes/quiz"));
app.use("/api/ai", require("./routes/ai"));
app.use("/api/roadmaps", require("./routes/roadmap"));
app.use("/api/jobs", require("./routes/jobs"));
app.use("/api/internships",require("./routes/internships"));
app.use("/api/missions",require("./routes/missions"));
app.use("/api/certificate", require("./routes/certificate"));


app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "CareerQuest API Running 🚀",
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed") return res.status(400).json({ msg: "Invalid JSON body" });
  const status = error.status || 500;
  if (status >= 500) logError("server", error);
  res.status(status).json({ msg: status < 500 ? error.message : "Server error" });
});

module.exports = app;

if (require.main === module) {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required");
  db.connect();
  db.checkSchema()
  .then(() => {
    console.log("✅ PostgreSQL Connected");

    app.listen(process.env.PORT || 5000, () => {
      console.log(
        `🚀 Server running on port ${process.env.PORT || 5000}`
      );
    });
  })
  .catch(async (err) => {
    console.error("❌ PostgreSQL Connection Error:");
    logError("server", err);
    await db.close();
    process.exitCode = 1;
  });
}
