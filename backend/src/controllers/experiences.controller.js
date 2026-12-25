import { pool } from "../config/db.js";
import { toCamelCase } from "../utils/case.js";

export async function listExperiences(_req, res, next) {
  try {
    const result = await pool.query(
      `SELECT *
       FROM experiences
       ORDER BY is_current DESC, start_date DESC, display_order ASC, id DESC`);

    return res.status(200).json({ experiences: toCamelCase(result.rows) });
  } catch (error) {
    return next(error);
  }
}
