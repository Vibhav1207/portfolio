import { pool } from "../config/db.js";
import { toCamelCase } from "../utils/case.js";

export async function getProfile(_req, res, next) {
  try {
    const [profileResult, linksResult] = await Promise.all([
      pool.query("SELECT * FROM portfolio_profile WHERE id = 1"),
      pool.query(
        "SELECT * FROM social_links WHERE profile_id = 1 ORDER BY display_order ASC, id ASC"
      ),
    ]);

    const profile = profileResult.rows[0] || {
      id: 1,
      full_name: "",
      headline: "",
      tagline: null,
      bio: "",
      location: null,
      email: null,
      availability_status: null,
      resume_url: null,
      avatar_url: null,
      updated_at: new Date().toISOString(),
    };

    return res.status(200).json({
      profile: {
        ...toCamelCase(profile),
        socialLinks: toCamelCase(linksResult.rows),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getStats(_req, res, next) {
  try {
    const result = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM projects) AS total_projects,
        (SELECT COUNT(*)::int FROM projects WHERE featured = TRUE) AS featured_projects,
        (SELECT COUNT(*)::int FROM technologies) AS total_technologies,
        (SELECT COUNT(*)::int FROM certificates) AS total_certificates,
        (SELECT COUNT(*)::int FROM comments WHERE status = 'approved') AS approved_comments,
        (SELECT COALESCE(SUM(likes_count), 0)::int FROM comments WHERE status = 'approved') AS total_comment_likes
    `);

    return res.status(200).json({
      stats: toCamelCase(result.rows[0]),
    });
  } catch (error) {
    return next(error);
  }
}
