import { pool } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { toCamelCase } from "../utils/case.js";

export async function listProjects(req, res, next) {
  try {
    const { search, technology, featured, page, limit } = req.validated.query;
    const conditions = [];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(p.title ILIKE $${params.length} OR p.summary ILIKE $${params.length} OR p.description ILIKE $${params.length})`
      );
    }

    if (featured !== undefined) {
      params.push(featured === "true");
      conditions.push(`p.featured = $${params.length}`);
    }

    if (technology) {
      params.push(technology.toLowerCase());
      conditions.push(`EXISTS (
        SELECT 1
        FROM project_technologies pt2
        INNER JOIN technologies t2 ON t2.id = pt2.technology_id
        WHERE pt2.project_id = p.id
          AND (LOWER(t2.slug) = $${params.length} OR LOWER(t2.name) = $${params.length})
      )`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total FROM projects p ${whereClause}`,
      params
    );
    const total = countResult.rows[0].total;

    const offset = (page - 1) * limit;
    const listParams = [...params, limit, offset];

    const result = await pool.query(
      `SELECT
         p.*,
         COALESCE(
           (
             SELECT json_agg(
               json_build_object(
                 'id', t.id,
                 'name', t.name,
                 'slug', t.slug,
                 'category', t.category,
                 'iconUrl', t.icon_url
               ) ORDER BY t.display_order ASC, t.name ASC
             )
             FROM project_technologies pt
             INNER JOIN technologies t ON t.id = pt.technology_id
             WHERE pt.project_id = p.id
           ),
           '[]'::json
         ) AS technologies
       FROM projects p
       ${whereClause}
       ORDER BY p.featured DESC, p.display_order ASC, p.id ASC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    return res.status(200).json({
      projects: toCamelCase(result.rows),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getProjectBySlug(req, res, next) {
  try {
    const { slug } = req.params;
    const projectResult = await pool.query(
      "SELECT * FROM projects WHERE slug = $1",
      [slug]
    );

    if (projectResult.rows.length === 0) {
      return next(new AppError(404, "Project not found", "PROJECT_NOT_FOUND"));
    }

    const project = projectResult.rows[0];

    const [techResult, featureResult] = await Promise.all([
      pool.query(
        `SELECT t.*
         FROM technologies t
         INNER JOIN project_technologies pt ON pt.technology_id = t.id
         WHERE pt.project_id = $1
         ORDER BY t.display_order ASC, t.name ASC`,
        [project.id]
      ),
      pool.query(
        `SELECT *
         FROM project_features
         WHERE project_id = $1
         ORDER BY display_order ASC, id ASC`,
        [project.id]
      ),
    ]);

    return res.status(200).json({
      project: {
        ...toCamelCase(project),
        technologies: toCamelCase(techResult.rows),
        features: toCamelCase(featureResult.rows),
      },
    });
  } catch (error) {
    return next(error);
  }
}
