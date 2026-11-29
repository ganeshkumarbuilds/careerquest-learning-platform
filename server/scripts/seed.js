const db = require("../config/db");
const logError = require("../config/log-error");
const levels = require("../src/main/resources/catalog/roadmap.json");
const listingKey = ["career", "company", "title"];
const catalogs = {
  jobs: { rows: require("../seedJobs"), key: listingKey },
  internships: { rows: require("../seedInternships"), key: listingKey },
  missions: { rows: require("../seedMissions"), key: ["missionType"] },
};

async function seedTable(table, rows, key, transaction) {
  const model = db.models()[table];
  const identify = row => JSON.stringify(key.map(field => row[field]));
  const existing = new Map((await model.findAll({ raw: true, transaction }))
    .map(row => [identify(row), row]));
  const seen = new Set();
  const pending = [];
  const counts = { inserted: 0, updated: 0, unchanged: 0 };
  const fields = Object.keys(rows[0]).filter(field => !key.includes(field));
  for (const row of rows) {
    const id = identify(row);
    if (seen.has(id)) throw new Error("Duplicate key in " + table + " seed data");
    seen.add(id);
    const previous = existing.get(id);
    if (previous && fields.every(field => previous[field] === row[field])) {
      counts.unchanged++;
      continue;
    }
    pending.push(row);
    counts[previous ? "updated" : "inserted"]++;
  }
  if (pending.length) {
    const options = { validate: true, transaction, returning: true };
    if (fields.length) {
      options.conflictAttributes = key;
      options.updateOnDuplicate = model.options.timestamps ? [...fields, "updatedAt"] : fields;
    }
    const written = await model.bulkCreate(pending, options);
    if (written.length !== pending.length) throw new Error("Incomplete seed for " + table);
  }
  return counts;
}

async function seed(selection, transaction) {
  const tables = selection ? [selection] : ["roadmaps", "roadmap_topics", ...Object.keys(catalogs)];
  if (selection && !Object.hasOwn(catalogs, selection)) throw new Error("Unknown catalog");
  // Serialize catalog writers so comparisons and counts stay valid through commit.
  await transaction.connection.query("LOCK TABLE " + tables.join(", ") + " IN SHARE ROW EXCLUSIVE MODE");
  const totals = {};
  if (!selection) {
    const careers = Object.keys(levels);
    totals.roadmaps = await seedTable("roadmaps", careers.map(career => ({ career })), ["career"], transaction);
    const parents = await db.models().roadmaps.findAll({ raw: true, transaction });
    const ids = new Map(parents.map(row => [row.career, row._id]));
    const topics = careers.flatMap(career => levels[career].flatMap(level => level.resources.map(resource => ({
      title: resource.title, description: level.title, lectureUrl: resource.url, xpReward: 10,
    }))).map((topic, position) => ({ ...topic, roadmap_id: ids.get(career), position })));
    totals.roadmap_topics = await seedTable("roadmap_topics", topics, ["roadmap_id", "position"], transaction);
  }
  for (const [name, { rows, key }] of Object.entries(catalogs)) {
    if (!selection || selection === name) totals[name] = await seedTable(name, rows, key, transaction);
  }
  return totals;
}

async function run(selection) {
  try {
    require("dotenv").config({ quiet: true });
    db.connect();
    await db.checkSchema();
    const counts = await db.transaction(transaction => seed(selection, transaction));
    console.table(counts);
  } catch (error) {
    logError("Catalog seed", error);
    process.exitCode = 1;
  } finally {
    await db.close();
  }
}

module.exports = { run };
if (require.main === module) run();
