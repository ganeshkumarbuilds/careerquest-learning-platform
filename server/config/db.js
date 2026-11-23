const pg = require("pg");
const { Sequelize } = require("sequelize");
const { readdir } = require("node:fs/promises");
const path = require("node:path");
const defineModels = require("../models/definitions");

let orm;
function connect(connectionString = process.env.DATABASE_URL, options = {}) {
  if (!connectionString) throw new Error("DATABASE_URL is required");
  // Let node-postgres handle Neon URI escaping, TLS and SCRAM channel binding.
  class PostgresClient extends pg.Client {
    constructor(config) {
      super({ ...config, connectionString, enableChannelBinding: true, ...options });
    }
  }
  orm = new Sequelize({
    dialect: "postgres", dialectModule: { ...pg, Client: PostgresClient },
    logging: false, pool: { max: 10, min: 0, idle: 10000 },
  });
  defineModels(orm);
}

function models() { return orm.models; }

async function query(sql, values) {
  const client = await orm.connectionManager.getConnection();
  try {
    return await client.query(sql, values);
  } finally {
    await orm.connectionManager.releaseConnection(client);
  }
}

function transaction(work) {
  return orm.transaction(work);
}

async function migrationFiles() {
  const names = await readdir(path.join(__dirname, "../migrations"));
  return names.filter(name => name.endsWith(".sql")).sort();
}

function schemaNotReady() {
  return Object.assign(new Error("CareerQuest schema is not ready"), { code: "SCHEMA_NOT_READY" });
}

async function checkSchema() {
  const tables = [...Object.keys(models()), "careerquest_migrations"];
  const existing = await query(`SELECT table_name FROM information_schema.tables
    WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' AND table_name = ANY($1::text[])`, [tables]);
  if (existing.rowCount !== tables.length) throw schemaNotReady();
  const { rows } = await query("SELECT name FROM careerquest_migrations");
  const files = await migrationFiles();
  const applied = new Set(rows.map(row => row.name));
  if (files.length !== applied.size || files.some(file => !applied.has(file))) throw schemaNotReady();
}

async function close() { if (orm) await orm.close(); }

module.exports = { connect, query, transaction, checkSchema, migrationFiles, close, models };
