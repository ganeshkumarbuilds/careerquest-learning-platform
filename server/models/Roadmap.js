const db = require("../config/db");

async function forCareer(career, transaction) {
  const roadmap = await db.models().roadmaps.findOne({
    where: { career },
    include: [{ association: "topics", attributes: ["_id", "title", "description", "lectureUrl", "xpReward"] }],
    order: [["topics", "position", "ASC"]], transaction,
  });
  return roadmap?.get({ plain: true });
}

function create({ career, topics = [] }) {
  return db.transaction(async transaction => {
    const models = db.models();
    const roadmap = await models.roadmaps.create({ career }, { transaction });
    await models.roadmap_topics.bulkCreate(topics.map((topic, position) => ({
      ...topic, position, roadmap_id: roadmap._id,
    })), { validate: true, transaction });
    return forCareer(career, transaction);
  });
}

module.exports = { forCareer, create };
