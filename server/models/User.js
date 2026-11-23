const db = require("../config/db");

async function create({ name, email, password, career = "Full Stack Dev" }) {
  const user = await db.models().users.create({ name, email, password, career });
  return user.get({ plain: true });
}

async function findByEmail(email) {
  const user = await db.models().users.findOne({ where: { email }, raw: true });
  return user ?? undefined;
}

async function findById(id, attributes) {
  const user = await db.models().users.findByPk(id, {
    attributes: attributes || { exclude: ["password"] },
    include: [{ association: "certificates", attributes: ["_id", "career", "issuedAt"] }],
    order: [["certificates", "insertion_order", "ASC"]],
  });
  return user?.get({ plain: true });
}

async function leaderboard() {
  return db.models().users.findAll({
    attributes: ["_id", "name", "career", "xp", "level"],
    order: [["xp", "DESC"], ["insertion_order", "ASC"]], raw: true,
  });
}

function issueCertificate(id, career) {
  return db.transaction(async transaction => {
    const [certificate, created] = await db.models().certificates.findOrCreate({
      where: { user_id: id, career }, transaction,
    });
    if (created) {
      // Issuance updated the profile timestamp when certificates were embedded.
      await transaction.connection.query('UPDATE users SET "updatedAt" = clock_timestamp() WHERE _id = $1', [id]);
    }
    return certificate.get({ plain: true });
  });
}

module.exports = { create, findByEmail, findById, leaderboard, issueCertificate };
