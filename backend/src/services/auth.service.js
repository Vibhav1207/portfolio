import { pool } from "../config/db.js";
import { env } from "../config/env.js";
import {
  generateOpaqueToken,
  hashWithSecret,
  sha256,
} from "../utils/crypto.js";

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
    maxAge: env.sessionTtlHours * 60 * 60 * 1000,
  };
}

export function getClearSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
  };
}

export async function createSession(adminUserId, req, db = pool) {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256(rawToken);
  const csrfToken = generateOpaqueToken(32);
  const ipHash = req.ip ? hashWithSecret(req.ip, env.appSecret) : null;
  const userAgent = (req.headers["user-agent"] || "").slice(0, 500);
  const expiresAt = new Date(
    Date.now() + env.sessionTtlHours * 60 * 60 * 1000
  );

  await db.query(
    `INSERT INTO auth_sessions (admin_user_id, token_hash, csrf_token, ip_hash, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [adminUserId, tokenHash, csrfToken, ipHash, userAgent, expiresAt]
  );

  return { rawToken, csrfToken, expiresAt };
}

export async function getActiveSessionByToken(rawToken, db = pool) {
  if (!rawToken || typeof rawToken !== "string") return null;

  const tokenHash = sha256(rawToken);
  const result = await db.query(
    `SELECT
       s.id AS session_id,
       s.csrf_token,
       s.expires_at,
       u.id AS admin_user_id,
       u.username,
       u.email,
       u.display_name,
       u.role,
       u.is_active
     FROM auth_sessions s
     INNER JOIN admin_users u ON u.id = s.admin_user_id
     WHERE s.token_hash = $1
       AND s.expires_at > CURRENT_TIMESTAMP
       AND u.is_active = TRUE`,
    [tokenHash]
  );

  return result.rows[0] || null;
}

export async function revokeSessionByToken(rawToken, db = pool) {
  if (!rawToken) return;
  const tokenHash = sha256(rawToken);
  await db.query("DELETE FROM auth_sessions WHERE token_hash = $1", [tokenHash]);
}

export async function touchSession(sessionId, db = pool) {
  await db.query(
    "UPDATE auth_sessions SET last_seen_at = CURRENT_TIMESTAMP WHERE id = $1",
    [sessionId]
  );
}

export async function pruneExpiredSessions(db = pool) {
  await db.query("DELETE FROM auth_sessions WHERE expires_at <= CURRENT_TIMESTAMP");
}
