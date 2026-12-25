import express from "express";
import {
  getProjectBySlug,
  listProjects,
} from "../controllers/projects.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { listProjectsQuerySchema } from "../validators/schemas.js";

const router = express.Router();

router.get("/", validate(listProjectsQuerySchema, "query"), listProjects);
router.get("/:slug", getProjectBySlug);

export default router;
