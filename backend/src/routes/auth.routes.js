import express from "express";
import { login, logout, getSession } from "../controllers/auth.controller.js";
import { requireAuth, requireCsrf } from "../middleware/auth.middleware.js";
import { authRateLimiter } from "../middleware/rate-limit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { loginSchema } from "../validators/schemas.js";

const router = express.Router();

// ==================== LOGIN ====================

router.post("/login", authRateLimiter, validate(loginSchema, "body"), login);

// ==================== SESSION ====================

router.get("/session", requireAuth, getSession);

// ==================== LOGOUT ====================

router.post("/logout", requireAuth, requireCsrf, logout);

export default router;
