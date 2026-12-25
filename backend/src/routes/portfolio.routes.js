import express from "express";
import { getProfile, getStats } from "../controllers/portfolio.controller.js";

const router = express.Router();

router.get("/profile", getProfile);
router.get("/stats", getStats);

export default router;
