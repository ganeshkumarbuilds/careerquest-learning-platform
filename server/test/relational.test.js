const { test } = require("node:test");
const assert = require("node:assert/strict");
const migrate = require("../scripts/migrate");
const db = require("../config/db");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const path = require("node:path");
const run = promisify(execFile);
const testDatabase = require("../test-support/database");
const Roadmap = require("../models/Roadmap");

test("fresh schema, repeatable explicit migrations, and model relationships", async t => {
  const close = await testDatabase(async database => {
    await assert.rejects(database.checkSchema(), { code: "SCHEMA_NOT_READY" });
    const { rows } = await database.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema=current_schema()");
    assert.equal(rows[0].n, 0);
  });
  t.after(close);
  await Promise.all([migrate(), migrate()]);
  assert.equal((await db.query("SELECT name FROM careerquest_migrations")).rowCount, 1);
  const model = db.models();
  for (const entity of Object.values(model)) assert.equal(await entity.count(), 0);
  const owner = await model.users.create({ name: "Owner", email: "owner@example.test", password: "hash" });
  await Roadmap.create({ career: "Existing", topics: [{ title: "First" }, { title: "Second" }] });
  const roadmap = await Roadmap.forCareer("Existing");
  assert.deepEqual(roadmap.topics.map(topic => topic.title), ["First", "Second"]);
  await model.certificates.create({ user_id: owner._id, career: "Existing" });
  await assert.rejects(model.certificates.create({ user_id: "missing", career: "A" }),
    { name: "SequelizeForeignKeyConstraintError" });
  await assert.rejects(model.roadmap_topics.create({ roadmap_id: "missing", position: 0, title: "A" }),
    { name: "SequelizeForeignKeyConstraintError" });

  const role = { company: "Example", career: "Track", title: "Role", applyLink: "https://example.test" };
  const specs = [
    [model.users, { name: "Test", email: "reader@example.test", password: "hash" }, "name"],
    [model.missions, { title: "Test", missionType: "test", xpReward: 20 }, "title"],
    [model.jobs, role, "title"], [model.internships, role, "title"],
    [model.roadmaps, { career: "New" }, "career"],
    [model.certificates, { user_id: owner._id, career: "Track" }, "career"],
    [model.roadmap_topics, { roadmap_id: roadmap._id, title: "Third", position: 2 }, "title"],
  ];
  for (const [entity, values, field] of specs) {
    const record = await entity.create(values);
    assert.equal((await entity.findByPk(record._id))[field], values[field]);
    await record.update({ [field]: "Updated" });
    assert.equal((await record.reload())[field], "Updated");
    await record.destroy();
    assert.equal(await entity.findByPk(record._id), null);
  }
  await model.users.destroy({ where: { _id: owner._id } });
  await model.roadmaps.destroy({ where: { career: "Existing" } });
  assert.equal(await model.certificates.count(), 0);
  assert.equal(await model.roadmap_topics.count(), 0);
});


test("seed entry points populate only catalogs and retain IDs on rerun", async t => {
  const close = await testDatabase();
  t.after(close);
  const { rows } = await db.query("SELECT current_schema() AS schema");
  const schema = rows[0].schema;
  assert.match(schema, /^test_[a-f0-9]{24}$/);
  const target = new URL(process.env.TEST_DATABASE_URL);
  target.searchParams.set("options", "-c search_path=" + schema);
  const env = { ...process.env, DATABASE_URL: target.href };
  async function snapshot() {
    for (const file of ["seedJobs.js", "seedInternships.js", "seedMissions.js"]) {
      await run(process.execPath, [path.join(__dirname, "..", file)], { env, cwd: __dirname });
    }
    const ids = {};
    for (const table of ["jobs", "internships", "missions"]) {
      ids[table] = (await db.models()[table].findAll({ attributes: ["_id"], order: [["insertion_order", "ASC"]], raw: true })).map(row => row._id);
      assert.ok(ids[table].length > 0);
    }
    return ids;
  }
  const first = await snapshot();
  assert.deepEqual(await snapshot(), first);
  assert.equal(await db.models().users.count(), 0);
});
