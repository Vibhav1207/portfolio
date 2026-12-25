import { pool } from "../config/db.js";

export function getHealth(_req, res) {
  return res.status(200).json({ status: "ok" });
}

export async function getReady(_req, res) {
  try {
    await pool.query("SELECT 1");
    return res.status(200).json({ status: "ready", database: "connected" });
  } catch (error) {
    console.error("[ready] Database readiness check failed:", error.message);
    return res.status(503).json({ status: "not_ready", database: "disconnected" });
  }
}
