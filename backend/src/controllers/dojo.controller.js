import { createHash } from "node:crypto";
import { pool } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { toCamelCase } from "../utils/case.js";

/**
 * Valid trial definitions with anti-abuse upper bounds and normalization reference scores.
 * Overall ranking sums normalized best scores: min(best_score / maxRef, 1) * 100 per trial (max 900).
 */
export const DOJO_TRIALS = {
  "ember-strike": { maxScore: 450, maxRef: 180, minDurationMs: 5000 },
  "perfect-parry": { maxScore: 900, maxRef: 240, minDurationMs: 5000 },
  "falling-leaves": { maxScore: 1500, maxRef: 260, minDurationMs: 5000 },
  "shadow-dodge": { maxScore: 1200, maxRef: 300, minDurationMs: 3000 },
  "silent-focus": { maxScore: 800, maxRef: 180, minDurationMs: 5000 },
  "blade-memory": { maxScore: 2000, maxRef: 200, minDurationMs: 3000 },
  "wind-runner": { maxScore: 1500, maxRef: 300, minDurationMs: 3000 },
  "precision-cut": { maxScore: 1200, maxRef: 220, minDurationMs: 5000 },
  "final-trial": { maxScore: 2000, maxRef: 320, minDurationMs: 5000 },
};

const TRIAL_IDS = Object.keys(DOJO_TRIALS);

function hashVisitor(visitorId) {
  if (!visitorId || typeof visitorId !== "string") return null;
  const trimmed = visitorId.trim();
  if (!trimmed) return null;
  return createHash("sha256").update(`dojo:${trimmed}`).digest("hex");
}

function buildMaxRefCaseSql(alias = "s") {
  const branches = TRIAL_IDS.map((id) => `WHEN '${id}' THEN ${DOJO_TRIALS[id].maxRef}.0`).join(" ");
  return `CASE ${alias}.trial_id ${branches} ELSE 100.0 END`;
}

export async function getDojoLeaderboard(req, res, next) {
  try {
    const trial = req.query.trial || "overall";
    const limit = req.query.limit || 15;

    if (trial === "overall") {
      const refCase = buildMaxRefCaseSql("s");
      const result = await pool.query(
        `WITH keyed AS (
           SELECT
             COALESCE(s.visitor_hash, 'anon-' || s.id::text) AS player_key,
             s.player_name,
             s.trial_id,
             MAX(s.score) AS best_score,
             MAX(s.updated_at) AS last_played,
             LEAST(MAX(s.score)::numeric / (${refCase}), 1.0) * 100.0 AS normalized_score
           FROM dojo_scores s
           GROUP BY player_key, s.player_name, s.trial_id
         )
         SELECT
           MAX(player_name) AS player_name,
           ROUND(SUM(normalized_score))::integer AS score,
           COUNT(*)::integer AS trials_completed,
           MAX(last_played) AS updated_at
         FROM keyed
         GROUP BY player_key
         ORDER BY score DESC, trials_completed DESC, updated_at ASC
         LIMIT $1`,
        [limit]);

      return res.status(200).json({
        trial: "overall",
        entries: toCamelCase(result.rows),
      });
    }

    if (!DOJO_TRIALS[trial]) {
      throw new AppError(400, "INVALID_TRIAL", "Unknown Dojo trial identifier");
    }

    const result = await pool.query(
      `SELECT id, trial_id, player_name, score, duration_ms, updated_at AS created_at
       FROM dojo_scores
       WHERE trial_id = $1
       ORDER BY score DESC, duration_ms ASC, created_at ASC
       LIMIT $2`,
      [trial, limit]);

    return res.status(200).json({
      trial,
      entries: toCamelCase(result.rows),
    });
  } catch (error) {
    return next(error);
  }
}

export async function submitDojoScore(req, res, next) {
  try {
    const { trialId, playerName, score, durationMs, visitorId } = req.body;
    const rule = DOJO_TRIALS[trialId];

    if (!rule) {
      throw new AppError(400, "INVALID_TRIAL", "Unknown Dojo trial identifier");
    }

    if (score > rule.maxScore) {
      throw new AppError(400, "INVALID_SCORE", "Submitted score exceeds allowed maximum for this trial");
    }

    if (durationMs < rule.minDurationMs) {
      throw new AppError(400, "INVALID_DURATION", "Submitted duration is shorter than allowed minimum");
    }

    const safeName = playerName.replace(/[<>]/g, "").trim();
    if (safeName.length < 2) {
      throw new AppError(400, "INVALID_PLAYER_NAME", "Player name must be at least 2 valid characters");
    }

    const visitorHash = hashVisitor(visitorId);

    let row;
    if (visitorHash) {
      const result = await pool.query(
        `INSERT INTO dojo_scores (trial_id, player_name, score, duration_ms, visitor_hash)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (visitor_hash, trial_id) WHERE visitor_hash IS NOT NULL
         DO UPDATE SET
           player_name = CASE WHEN EXCLUDED.score >= dojo_scores.score THEN EXCLUDED.player_name ELSE dojo_scores.player_name END,
           score = GREATEST(dojo_scores.score, EXCLUDED.score),
           duration_ms = CASE WHEN EXCLUDED.score > dojo_scores.score THEN EXCLUDED.duration_ms ELSE dojo_scores.duration_ms END,
           updated_at = CASE WHEN EXCLUDED.score >= dojo_scores.score THEN CURRENT_TIMESTAMP ELSE dojo_scores.updated_at END
         RETURNING id, trial_id, player_name, score, duration_ms, updated_at AS created_at`,
        [trialId, safeName, score, durationMs, visitorHash]);
      row = result.rows[0];
    } else {
      const result = await pool.query(
        `INSERT INTO dojo_scores (trial_id, player_name, score, duration_ms)
         VALUES ($1, $2, $3, $4)
         RETURNING id, trial_id, player_name, score, duration_ms, created_at`,
        [trialId, safeName, score, durationMs]);
      row = result.rows[0];
    }

    return res.status(201).json({ entry: toCamelCase(row) });
  } catch (error) {
    return next(error);
  }
}
