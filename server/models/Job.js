const db = require("../config/db");

async function upsert(item, transaction) {
  const [record] = await db.models().jobs.bulkCreate([item], {
    conflictAttributes: ["career", "company", "title"],
    updateOnDuplicate: ["location", "applyLink", "salary"],
    validate: true, transaction,
  });
  return record.get({ plain: true });
}

function forCareer(career) {
  return db.models().jobs.findAll({ where: { career }, order: [["insertion_order", "ASC"]], raw: true });
}

module.exports = { upsert, forCareer };
