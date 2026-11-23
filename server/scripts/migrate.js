const { Umzug } = require("umzug");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const db = require("../config/db");

async function migrate() {
  const files = await db.migrationFiles();
  return db.transaction(async transaction => {
    const client = transaction.connection;
    await client.query("SELECT pg_advisory_xact_lock(712483120)");
    await client.query(`CREATE TABLE IF NOT EXISTS careerquest_migrations (
      name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
    const { rows } = await client.query("SELECT name FROM careerquest_migrations");
    if (rows.some(row => !files.includes(row.name))) {
      throw new Error("Unrecognized migration history");
    }
    // Schema changes and the migration ledger commit together under the same lock.
    const runner = new Umzug({
      logger: undefined,
      migrations: files.map(name => ({
        name, up: async () => client.query(await readFile(path.join(__dirname, "../migrations", name), "utf8")),
      })),
      storage: {
        executed: async () => (await client.query("SELECT name FROM careerquest_migrations ORDER BY name")).rows.map(r => r.name),
        logMigration: ({ name }) => client.query("INSERT INTO careerquest_migrations (name) VALUES ($1)", [name]),
        unlogMigration: () => { throw new Error("Use a forward migration to change the schema"); },
      },
    });
    await runner.up();
  });
}

if (require.main === module) {
  require("dotenv").config({ quiet: true });
  async function main() {
    db.connect();
    try {
      await migrate();
      console.log("PostgreSQL migrations applied");
    } finally {
      await db.close();
    }
  }
  main().catch(error => {
    require("../config/log-error")("PostgreSQL migration", error);
    process.exitCode = 1;
  });
}

module.exports = migrate;
