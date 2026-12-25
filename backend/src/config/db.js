import pg from "pg";

const { Pool } = pg;

export const pool = new Pool();

export async function withTransaction(callback, targetPool = pool) {
  const client = await targetPool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
