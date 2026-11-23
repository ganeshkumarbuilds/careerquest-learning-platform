function calculateLevel(xp) {
  if (xp >= 6500) return 7;
  if (xp >= 4500) return 6;
  if (xp >= 3000) return 5;
  if (xp >= 1800) return 4;
  if (xp >= 900) return 3;
  if (xp >= 400) return 2;
  return 1;
}

function unlockBadges(user) {
  const badges = [];

  if (user.xp >= 50) badges.push("🚀 Beginner");
  if (user.xp >= 200) badges.push("⚡ Learner");
  if (user.xp >= 500) badges.push("🏆 Champion");
  if (user.level >= 5) badges.push("🎯 Master");
  if (user.level >= 7) badges.push("👑 Legend");
  if (user.streak >= 7) badges.push("🔥 Dedicated");

  user.badges = [...new Set([...user.badges, ...badges])];
}

const db = require("./config/db");
const DailyMission = require("./models/DailyMission");

function recordActivity(user, type, xp, missions, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  const lastDay = user.lastActiveDate?.toISOString().slice(0, 10);
  const yesterday = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
  if (lastDay !== day || !user.streak) {
    user.streak = lastDay === yesterday ? user.streak + 1 : 1;
  }
  user.lastActiveDate = now;
  if (user.daily?.day !== day) {
    user.daily = { day, activities: [], missions: [], baseXP: 0, bonus: false };
  }
  const daily = user.daily;
  daily.baseXP += xp;
  if (!daily.activities.includes(type)) daily.activities.push(type);
  let reward = xp;
  for (const mission of missions) {
    const key = String(mission._id);
    const completed = daily.activities.includes(mission.missionType)
      || mission.missionType === "streak"
      || (mission.missionType === "xp" && daily.baseXP >= 100);
    if (completed && !daily.missions.includes(key)) {
      daily.missions.push(key);
      reward += mission.xpReward;
    }
  }
  if (!daily.bonus && missions.length && missions.every(m => daily.missions.includes(String(m._id)))) {
    daily.bonus = true;
    reward += 50;
  }
  user.xp += reward;
  user.level = calculateLevel(user.xp);
  unlockBadges(user);
  return reward;
}

async function updateProgress(id, change) {
  return db.transaction(async transaction => {
    const record = await db.models().users.findByPk(id, {
      attributes: { exclude: ["password"] }, transaction, lock: transaction.LOCK.UPDATE,
    });
    if (!record) throw Object.assign(new Error("User not found"), { status: 404 });

    // Callbacks mutate arrays and daily JSON. Keep the ORM's original values intact
    // so it detects nested changes and skips saves for duplicate completions.
    const user = structuredClone(record.get({ plain: true }));
    const activity = await change(user, transaction);
    const earned = activity ? recordActivity(user, activity.type, activity.xp, await DailyMission.list(transaction)) : 0;
    record.set(user);
    if (record.changed()) await record.save({ transaction });
    return { xp: user.xp, level: user.level, streak: user.streak, badges: user.badges,
      completedTasks: user.completedTasks, earned };
  });
}

module.exports = { recordActivity, updateProgress };
