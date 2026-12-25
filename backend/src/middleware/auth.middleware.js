import { env } from "../config/env.js";
import { getActiveSessionByToken, touchSession } from "../services/auth.service.js";
import { AppError } from "../utils/AppError.js";
import { timingSafeEqualStrings } from "../utils/crypto.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export async function requireAuth(req, res, next) {
  try {
    const rawToken = req.cookies?.[env.sessionCookieName];
    if (!rawToken) {
      return next(new AppError(401, "Authentication required", "UNAUTHORIZED"));
    }

    const session = await getActiveSessionByToken(rawToken);
    if (!session) {
      return next(new AppError(401, "Invalid or expired session", "UNAUTHORIZED"));
    }

    req.admin = {
      id: session.admin_user_id,
      username: session.username,
      email: session.email,
      displayName: session.display_name,
      role: session.role,
    };
    req.session = {
      id: session.session_id,
      csrfToken: session.csrf_token,
      expiresAt: session.expires_at,
    };

    touchSession(session.session_id).catch(() => {});
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const headerToken = req.headers["x-csrf-token"];
  const expectedToken = req.session?.csrfToken;

  if (
    !headerToken ||
    typeof headerToken !== "string" ||
    !expectedToken ||
    !timingSafeEqualStrings(headerToken, expectedToken)
  ) {
    return next(new AppError(403, "Invalid CSRF token", "INVALID_CSRF_TOKEN"));
  }

  return next();
}
