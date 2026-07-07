import { describe, expect, it } from "vitest";
import { pool } from "../src/db/client.js";

const run = process.env.RUN_DB_TESTS === "1" ? describe : describe.skip;

run("database integration", () => {
  it("uses a real PostgreSQL connection", async () => {
    const result = await pool.query("select current_database() as database_name");
    expect(result.rows[0].database_name).toBeTruthy();
  });
});
