import { pool, withTransaction } from "../config/db.js";
import { env } from "../config/env.js";
import { saveImage } from "../services/storage.service.js";
import { AppError } from "../utils/AppError.js";
import { toCamelCase } from "../utils/case.js";
import { hashWithSecret } from "../utils/crypto.js";

export async function listPublicComments(req, res, next) {
  try {
    const { page, limit } = req.validated.query;
    const offset = (page - 1) * limit;

    const [countResult, result] = await Promise.all([
      pool.query("SELECT COUNT(*)::int AS total FROM comments WHERE status = 'approved'"),
      pool.query(
        `SELECT id, author_name, author_role, content, image_url, is_pinned, likes_count, created_at
         FROM comments
         WHERE status = 'approved'
         ORDER BY is_pinned DESC, created_at DESC, id DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset]
      ),
    ]);

    const total = countResult.rows[0].total;
    return res.status(200).json({
      comments: toCamelCase(result.rows),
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

export async function createComment(req, res, next) {
  try {
    const { authorName, authorRole, content } = req.validated.body;
    let imageUrl = null;

    if (req.file) {
      const saved = await saveImage(req.file, "comments");
      imageUrl = saved.url;
    }

    const result = await pool.query(
      `INSERT INTO comments (author_name, author_role, content, image_url, status)
       VALUES ($1, $2, $3, $4, 'pending')
       RETURNING id, author_name, author_role, content, image_url, status, is_pinned, likes_count, created_at`,
      [authorName, authorRole || null, content, imageUrl]
    );

    return res.status(201).json({
      message: "Comment submitted and awaiting moderation",
      comment: toCamelCase(result.rows[0]),
    });
  } catch (error) {
    return next(error);
  }
}

export async function likeComment(req, res, next) {
  try {
    const { id } = req.validated.params;
    const voterIdentity = `${req.ip || "unknown"}|${req.headers["user-agent"] || "unknown"}`;
    const voterHash = hashWithSecret(voterIdentity, env.appSecret);

    const outcome = await withTransaction(async (client) => {
      const commentCheck = await client.query(
        "SELECT id, likes_count FROM comments WHERE id = $1 AND status = 'approved'",
        [id]
      );

      if (commentCheck.rows.length === 0) {
        throw new AppError(404, "Comment not found", "COMMENT_NOT_FOUND");
      }

      const insertLike = await client.query(
        `INSERT INTO comment_likes (comment_id, voter_hash)
         VALUES ($1, $2)
         ON CONFLICT (comment_id, voter_hash) DO NOTHING
         RETURNING id`,
        [id, voterHash]
      );

      if (insertLike.rows.length === 0) {
        return {
          alreadyLiked: true,
          likesCount: commentCheck.rows[0].likes_count,
        };
      }

      const updated = await client.query(
        `UPDATE comments
         SET likes_count = likes_count + 1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING likes_count`,
        [id]
      );

      return {
        alreadyLiked: false,
        likesCount: updated.rows[0].likes_count,
      };
    });

    if (outcome.alreadyLiked) {
      return res.status(409).json({
        error: {
          code: "ALREADY_LIKED",
          message: "You have already liked this comment",
        },
        likesCount: outcome.likesCount,
      });
    }

    return res.status(200).json({
      liked: true,
      likesCount: outcome.likesCount,
    });
  } catch (error) {
    return next(error);
  }
}
