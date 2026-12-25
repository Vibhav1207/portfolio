import { pool } from "../config/db.js";
import { toCamelCase } from "../utils/case.js";

export async function listTechnologies(req, res, next) {
  try {
    const { category, search, featured } = req.validated.query;
    const conditions = [];
    const params = [];

    if (category) {
      params.push(category.toLowerCase());
      conditions.push(`LOWER(category) = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(name ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length})`
      );
    }

    if (featured !== undefined) {
      params.push(featured === "true");
      conditions.push(`featured = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const result = await pool.query(
      `SELECT *
       FROM technologies
       ${whereClause}
       ORDER BY display_order ASC, category ASC, name ASC`,
      params
    );

    return res.status(200).json({
      technologies: toCamelCase(result.rows),
    });
  } catch (error) {
    return next(error);
  }
}
