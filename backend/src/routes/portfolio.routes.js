import express from "express";
import { getProfile, getStats } from "../controllers/portfolio.controller.js";
import { listExperiences } from "../controllers/experiences.controller.js";

const router = express.Router();

router.get("/profile", getProfile);
router.get("/stats", getStats);
router.get("/experiences", listExperiences);

export default router;
