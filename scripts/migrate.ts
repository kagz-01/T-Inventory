import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

// Applies database/migrations/*.sql in filename order inside a single
// transaction per file, and records what ran in schema_migrations so re-running
// is a no-op. Migrations themselves are written to be idempotent as well, so a
// partially applied migration can be re-applied by hand.
//
// Requires DIRECT_DATABASE_URL (a Postgres connection string) — Supabase's
// pooled/transactional URLs will not accept DDL reliably, so use the direct
// (non-pooled) connection. If you would rather paste SQL by hand, run the
// files in database/migrations in order via the Supabase SQL Editor instead.

function loadEnvFile() {
  try {
    for (const line of readFileSync(".env.local", "utf8").split("\n")) {
      const match = line.match(/^([A-Za-z_]+)=(.*)$/);
      if (!match) continue;
      const value = match[2].trim().replace(/^["']|["']$/g, "");
      if (!process.env[match[1]]) process.env[match[1]] = value;
    }
  } catch {
    // .env.local optional — env may already be populated
  }
}

loadEnvFile();

const MIGRATIONS_DIR = join(process.cwd(), "database", "migrations");

async function main() {
  const connectionString = process.env.DIRECT_DATABASE_URL;
  if (!connectionString) {
    console.error(
      "DIRECT_DATABASE_URL is not set.\n" +
        "Add it to .env.local (Supabase Dashboard > Connect > Direct connection), " +
        "or apply database/migrations/*.sql in order via the SQL Editor."
    );
    process.exit(1);
  }

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  if (files.length === 0) {
    console.error("No migrations found in database/migrations");
    process.exit(1);
  }

  const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });

  try {
    await client.connect();

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        appliedAt timestamptz NOT NULL DEFAULT now()
      )
    `);

    const { rows } = await client.query<{ filename: string }>(
      "SELECT filename FROM schema_migrations"
    );
    const applied = new Set(rows.map((r) => r.filename));

    let count = 0;
    for (const file of files) {
      if (applied.has(file)) {
        console.log(`  skip  ${file} (already applied)`);
        continue;
      }

      const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf8");

      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [file]);
        await client.query("COMMIT");
        console.log(`  ok    ${file}`);
        count++;
      } catch (err) {
        await client.query("ROLLBACK");
        console.error(`  FAIL  ${file}`);
        console.error(err instanceof Error ? err.message : err);
        process.exit(1);
      }
    }

    console.log(`\n${count} migration(s) applied.`);
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();