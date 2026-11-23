const db = require("../config/db");

async function upsert(item, transaction) {
  const [record] = await db.models().internships.bulkCreate([item], {
    conflictAttributes: ["career", "company", "title"],
    updateOnDuplicate: ["location", "applyLink", "stipend", "duration", "updatedAt"],
    validate: true, transaction,
  });
  return record.get({ plain: true });
}

function forCareer(career) {
  return db.models().internships.findAll({ where: { career }, order: [["insertion_order", "ASC"]], raw: true });
}

async function exists(id, career, transaction) {
  return Boolean(await db.models().internships.findOne({
    where: { _id: id, career }, attributes: ["_id"], raw: true, transaction,
  }));
}

module.exports = { upsert, forCareer, exists };
