import express from "express";
import { getSession, login, logout } from "../controllers/auth.controller.js";
import { requireAuth, requireCsrf } from "../middleware/auth.middleware.js";
import { authRateLimiter } from "../middleware/rate-limit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { loginSchema } from "../validators/schemas.js";

const router = express.Router();

router.post("/login", authRateLimiter, validate(loginSchema, "body"), login);
router.get("/session", requireAuth, getSession);
router.post("/logout", requireAuth, requireCsrf, logout);

export default router;
