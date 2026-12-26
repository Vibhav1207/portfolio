import { createHash } from "node:crypto";
import { pool } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { toCamelCase } from "../utils/case.js";

const DIFFICULTY_MULT = { easy: 1.0, normal: 1.25, hard: 1.6 };
const MIN_DURATION_MS = 3000;
const MAX_SCORE = 3500;

function hashVisitor(visitorId) {
  if (!visitorId || typeof visitorId !== "string") return null;
  const trimmed = visitorId.trim();
  if (!trimmed) return null;
  return createHash("sha256").update(`duel:${trimmed}`).digest("hex");
}

/**
 * Deterministic scoring formula shared conceptually with the client.
 * Client-submitted results are validated for plausible bounds (not claimed cheat-proof).
 */
export async function getDuelLeaderboard(req, res, next) {
  try {
    const difficulty = req.query.difficulty || "all";
    const limit = req.query.limit || 15;

    if (difficulty === "all") {
      const result = await pool.query(
        `SELECT id, player_name, difficulty, won, rounds_won, rounds_lost,
                perfect_parries, damage_dealt, duration_ms, score, updated_at AS created_at
         FROM duel_scores
         ORDER BY score DESC, won DESC, duration_ms ASC, created_at ASC
         LIMIT $1`,
        [limit]);

      return res.status(200).json({ difficulty, entries: toCamelCase(result.rows) });
    }

    if (!DIFFICULTY_MULT[difficulty]) {
      throw new AppError(400, "INVALID_DIFFICULTY", "Unknown difficulty level");
    }

    const result = await pool.query(
      `SELECT id, player_name, difficulty, won, rounds_won, rounds_lost,
              perfect_parries, damage_dealt, duration_ms, score, updated_at AS created_at
       FROM duel_scores
       WHERE difficulty = $1
       ORDER BY score DESC, won DESC, duration_ms ASC, created_at ASC
       LIMIT $2`,
      [difficulty, limit]);

    return res.status(200).json({ difficulty, entries: toCamelCase(result.rows) });
  } catch (error) {
    return next(error);
  }
}

export async function submitDuelScore(req, res, next) {
  try {
    const {
      playerName,
      difficulty,
      won,
      roundsWon,
      roundsLost,
      perfectParries,
      damageDealt,
      durationMs,
      score,
      visitorId,
    } = req.body;

    if (!DIFFICULTY_MULT[difficulty]) {
      throw new AppError(400, "INVALID_DIFFICULTY", "Unknown difficulty level");
    }

    if (durationMs < MIN_DURATION_MS) {
      throw new AppError(400, "INVALID_DURATION", "Match duration is shorter than allowed minimum");
    }

    if (score > MAX_SCORE) {
      throw new AppError(400, "INVALID_SCORE", "Submitted score exceeds allowed maximum");
    }

    if (won && roundsWon !== 2) {
      throw new AppError(400, "INVALID_RESULT", "Winning a best-of-three match requires 2 round wins");
    }

    const safeName = playerName.replace(/[<>]/g, "").trim();
    if (safeName.length < 2) {
      throw new AppError(400, "INVALID_PLAYER_NAME", "Player name must be at least 2 valid characters");
    }

    const visitorHash = hashVisitor(visitorId);

    let row;
    if (visitorHash) {
      const result = await pool.query(
        `INSERT INTO duel_scores (
           player_name, difficulty, won, rounds_won, rounds_lost,
           perfect_parries, damage_dealt, duration_ms, score, visitor_hash
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (visitor_hash, difficulty) WHERE visitor_hash IS NOT NULL
         DO UPDATE SET
           player_name = CASE WHEN EXCLUDED.score >= duel_scores.score THEN EXCLUDED.player_name ELSE duel_scores.player_name END,
           won = CASE WHEN EXCLUDED.score >= duel_scores.score THEN EXCLUDED.won ELSE duel_scores.won END,
           rounds_won = CASE WHEN EXCLUDED.score >= duel_scores.score THEN EXCLUDED.rounds_won ELSE duel_scores.rounds_won END,
           rounds_lost = CASE WHEN EXCLUDED.score >= duel_scores.score THEN EXCLUDED.rounds_lost ELSE duel_scores.rounds_lost END,
           perfect_parries = CASE WHEN EXCLUDED.score >= duel_scores.score THEN EXCLUDED.perfect_parries ELSE duel_scores.perfect_parries END,
           damage_dealt = CASE WHEN EXCLUDED.score >= duel_scores.score THEN EXCLUDED.damage_dealt ELSE duel_scores.damage_dealt END,
           duration_ms = CASE WHEN EXCLUDED.score > duel_scores.score THEN EXCLUDED.duration_ms ELSE duel_scores.duration_ms END,
           score = GREATEST(duel_scores.score, EXCLUDED.score),
           updated_at = CASE WHEN EXCLUDED.score >= duel_scores.score THEN CURRENT_TIMESTAMP ELSE duel_scores.updated_at END
         RETURNING id, player_name, difficulty, won, rounds_won, rounds_lost,
                   perfect_parries, damage_dealt, duration_ms, score, updated_at AS created_at`,
        [safeName, difficulty, won, roundsWon, roundsLost, perfectParries, damageDealt, durationMs, score, visitorHash]);
      row = result.rows[0];
    } else {
      const result = await pool.query(
        `INSERT INTO duel_scores (
           player_name, difficulty, won, rounds_won, rounds_lost,
           perfect_parries, damage_dealt, duration_ms, score
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, player_name, difficulty, won, rounds_won, rounds_lost,
                   perfect_parries, damage_dealt, duration_ms, score, created_at`,
        [safeName, difficulty, won, roundsWon, roundsLost, perfectParries, damageDealt, durationMs, score]);
      row = result.rows[0];
    }

    return res.status(201).json({ entry: toCamelCase(row) });
  } catch (error) {
    return next(error);
  }
}
