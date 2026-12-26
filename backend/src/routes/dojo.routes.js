import express from "express";
import { getDojoLeaderboard, submitDojoScore } from "../controllers/dojo.controller.js";
import { getDuelLeaderboard, submitDuelScore } from "../controllers/duel.controller.js";
import { publicWriteRateLimiter } from "../middleware/rate-limit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  dojoLeaderboardQuerySchema,
  duelLeaderboardQuerySchema,
  submitDojoScoreSchema,
  submitDuelScoreSchema,
} from "../validators/schemas.js";

const router = express.Router();

// Historical Nine Trials endpoints (preserved)
router.get("/leaderboard", validate(dojoLeaderboardQuerySchema, "query"), getDojoLeaderboard);
router.post("/scores", publicWriteRateLimiter, validate(submitDojoScoreSchema), submitDojoScore);

// Samurai Duel — The Crimson Blade endpoints
router.get("/duel/leaderboard", validate(duelLeaderboardQuerySchema, "query"), getDuelLeaderboard);
router.post("/duel/scores", publicWriteRateLimiter, validate(submitDuelScoreSchema), submitDuelScore);

export default router;
