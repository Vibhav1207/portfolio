import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "../src/config/db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(__dirname, "migrations");

export async function runMigrations({ targetPool = pool, logger = console } = {}) {
  const client = await targetPool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const appliedResult = await client.query(
      "SELECT filename FROM schema_migrations ORDER BY filename ASC"
    );
    const applied = new Set(appliedResult.rows.map((row) => row.filename));

    const entries = await fs.readdir(migrationsDir);
    const sqlFiles = entries.filter((name) => name.endsWith(".sql")).sort();

    let count = 0;
    for (const filename of sqlFiles) {
      if (applied.has(filename)) {
        logger.log(`[migrate] skip ${filename} (already applied)`);
        continue;
      }

      const sql = await fs.readFile(path.join(migrationsDir, filename), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (filename) VALUES ($1)",
          [filename]
        );
        await client.query("COMMIT");
        count += 1;
        logger.log(`[migrate] applied ${filename}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(`Migration failed (${filename}): ${error.message}`, {
          cause: error,
        });
      }
    }

    logger.log(`[migrate] done (${count} new migration(s) applied)`);
    return count;
  } finally {
    client.release();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  runMigrations()
    .then(() => pool.end())
    .catch(async (error) => {
      console.error(error);
      await pool.end();
      process.exit(1);
    });
}
