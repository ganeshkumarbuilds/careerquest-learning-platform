const { DataTypes: T, literal } = require("sequelize");

module.exports = function defineModels(orm) {
  function required(type, defaultValue) {
    return { type, allowNull: false, ...(defaultValue !== undefined && { defaultValue }) };
  }
  function table(name, fields, options = {}) {
    return orm.define(name, {
      _id: { ...required(T.TEXT, literal("left(replace(gen_random_uuid()::text, '-', ''), 24)")), primaryKey: true },
      ...fields,
    }, { tableName: name, timestamps: false, ...options });
  }
  const users = table("users", {
    __v: required(T.INTEGER, 0), name: required(T.TEXT), email: { ...required(T.TEXT), unique: true },
    password: required(T.TEXT), career: required(T.TEXT, "Full Stack Dev"),
    xp: required(T.INTEGER, 0), level: required(T.INTEGER, 1), streak: required(T.INTEGER, 0),
    lastActiveDate: required(T.DATE, T.NOW), badges: required(T.ARRAY(T.TEXT), []),
    completedTasks: required(T.ARRAY(T.TEXT), []), quizzesPassed: required(T.ARRAY(T.TEXT), []),
    completedLectures: required(T.ARRAY(T.TEXT), []), daily: required(T.JSONB, { activities: [], missions: [] }),
    roadmapProgress: required(T.INTEGER, 0), resumeScore: required(T.INTEGER, 0),
    aptitudeScore: required(T.INTEGER, 0), interviewScore: required(T.INTEGER, 0), dsaSolved: required(T.INTEGER, 0),
  }, { timestamps: true, version: "__v", indexes: [{ name: "users_leaderboard", fields: [{ name: "xp", order: "DESC" }, "insertion_order"] }] });

  const certificates = table("certificates", { career: required(T.TEXT), issuedAt: required(T.DATE, T.NOW) },
    { indexes: [{ unique: true, fields: ["user_id", "career"] }] });
  const owner = { name: "user_id", allowNull: false };
  users.hasMany(certificates, { foreignKey: owner, as: "certificates", onDelete: "CASCADE" });
  certificates.belongsTo(users, { foreignKey: owner, onDelete: "CASCADE" });

  const roadmaps = table("roadmaps", {
    __v: required(T.INTEGER, 0), career: { ...required(T.TEXT), unique: true },
  }, { timestamps: true });
  const topics = table("roadmap_topics", {
    title: required(T.TEXT), description: { type: T.TEXT, defaultValue: "" },
    lectureUrl: { type: T.TEXT, defaultValue: "" }, xpReward: { type: T.INTEGER, defaultValue: 20 },
    position: { ...required(T.INTEGER), validate: { min: 0 } },
  }, { indexes: [{ unique: true, fields: ["roadmap_id", "position"] }] });
  const parent = { name: "roadmap_id", allowNull: false };
  roadmaps.hasMany(topics, { foreignKey: parent, as: "topics", onDelete: "CASCADE" });
  topics.belongsTo(roadmaps, { foreignKey: parent, onDelete: "CASCADE" });

  const listing = {
    __v: required(T.INTEGER, 0), career: required(T.TEXT), title: required(T.TEXT), company: required(T.TEXT),
    location: required(T.TEXT, "Remote"), applyLink: required(T.TEXT),
  };
  const catalogKey = ["career", "company", "title"];
  table("jobs", { ...listing, salary: required(T.TEXT, "Not Disclosed") },
    { indexes: [{ unique: true, fields: catalogKey }] });
  table("internships", { ...listing, stipend: required(T.TEXT, "Not Disclosed"), duration: required(T.TEXT, "3 Months") },
    { timestamps: true, indexes: [{ unique: true, fields: catalogKey }] });
  table("missions", {
    __v: required(T.INTEGER, 0), title: required(T.TEXT), description: required(T.TEXT, ""),
    missionType: { ...required(T.TEXT), unique: true }, xpReward: required(T.INTEGER),
  });
};
