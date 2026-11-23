const { Client } = require("pg");
const { randomBytes } = require("node:crypto");
const db = require("../config/db");

async function testDatabase(beforeMigrations) {
  const connectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString) throw new Error("Set TEST_DATABASE_URL to a PostgreSQL test database");
  const admin = new Client({ connectionString });
  await admin.connect();
  const schema = "test_" + randomBytes(12).toString("hex");
  async function close() {
    try {
      await db.close();
      await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally {
      await admin.end();
    }
  }
  try {
    await admin.query(`CREATE SCHEMA "${schema}"`);
    db.connect(connectionString, { options: `-c search_path=${schema}` });
    const current = await db.query("SELECT current_schema() AS name");
    if (current.rows[0].name !== schema) throw new Error("Unable to isolate test schema");
    if (beforeMigrations) await beforeMigrations(db);
    await require("../scripts/migrate")();
    await db.checkSchema();
    return close;
  } catch (error) {
    await close();
    throw error;
  }
}
module.exports = testDatabase;
