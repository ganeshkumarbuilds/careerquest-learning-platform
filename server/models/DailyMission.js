const db = require("../config/db");

async function upsert(item, transaction) {
  const [record] = await db.models().missions.bulkCreate([item], {
    conflictAttributes: ["missionType"],
    updateOnDuplicate: ["title", "description", "xpReward"],
    validate: true, transaction,
  });
  return record.get({ plain: true });
}

function list(transaction) {
  return db.models().missions.findAll({ order: [["insertion_order", "ASC"]], raw: true, transaction });
}

module.exports = { upsert, list };
