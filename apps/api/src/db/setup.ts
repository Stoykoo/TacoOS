import pg from "pg";
import { config } from "../config.js";

const target = new URL(config.databaseUrl);
const databaseName = target.pathname.replace("/", "");
target.pathname = "/postgres";

const client = new pg.Client({ connectionString: target.toString() });

await client.connect();
const exists = await client.query("select 1 from pg_database where datname = $1", [databaseName]);
if (exists.rowCount === 0) {
  await client.query(`create database ${pg.escapeIdentifier(databaseName)}`);
  console.log(`created database ${databaseName}`);
} else {
  console.log(`database ${databaseName} already exists`);
}
await client.end();
