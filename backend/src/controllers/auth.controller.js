import { pool } from "../config/db.js";
import { env } from "../config/env.js";
import {
  createSession,
  getClearSessionCookieOptions,
  getSessionCookieOptions,
  pruneExpiredSessions,
  revokeSessionByToken,
} from "../services/auth.service.js";
import { AppError } from "../utils/AppError.js";
import { verifyPassword } from "../utils/crypto.js";

export async function login(req, res, next) {
  try {
    const { identifier, password } = req.validated.body;

    const result = await pool.query(
      `SELECT id, username, email, password_hash, display_name, role, is_active
       FROM admin_users
       WHERE (LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($1))
       LIMIT 1`,
      [identifier]
    );

    const user = result.rows[0];
    if (!user || !user.is_active) {
      return next(new AppError(401, "Invalid credentials", "INVALID_CREDENTIALS"));
    }

    const validPassword = await verifyPassword(password, user.password_hash);
    if (!validPassword) {
      return next(new AppError(401, "Invalid credentials", "INVALID_CREDENTIALS"));
    }

    await pool.query(
      "UPDATE admin_users SET last_login_at = CURRENT_TIMESTAMP WHERE id = $1",
      [user.id]
    );

    pruneExpiredSessions().catch(() => {});

    const session = await createSession(user.id, req);
    res.cookie(env.sessionCookieName, session.rawToken, getSessionCookieOptions());

    return res.status(200).json({
      admin: {
        id: user.id,
        username: user.username,
        email: user.email,
        displayName: user.display_name,
        role: user.role,
      },
      csrfToken: session.csrfToken,
      expiresAt: session.expiresAt.toISOString(),
    });
  } catch (error) {
    return next(error);
  }
}

export async function logout(req, res, next) {
  try {
    const rawToken = req.cookies?.[env.sessionCookieName];
    if (rawToken) {
      await revokeSessionByToken(rawToken);
    }
    res.clearCookie(env.sessionCookieName, getClearSessionCookieOptions());
    return res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    return next(error);
  }
}

export function getSession(req, res) {
  return res.status(200).json({
    admin: req.admin,
    csrfToken: req.session.csrfToken,
    expiresAt:
      req.session.expiresAt instanceof Date
        ? req.session.expiresAt.toISOString()
        : req.session.expiresAt,
  });
}
