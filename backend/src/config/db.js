import pg from "pg";

const { Pool } = pg;

export const pool = new Pool();

export async function withTransaction(callback, targetPool = pool) {
  const client = await targetPool.connect();

  let destroyConnection = false;

  try {
    await client.query("BEGIN");

    const result = await callback(client);

    await client.query("COMMIT");

    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      destroyConnection = true;

      console.error("[database] Transaction rollback failed.");
    }

    throw error;
  } finally {
    client.release(destroyConnection);
  }
}
