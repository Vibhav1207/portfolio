import express from "express";
import { listTechnologies } from "../controllers/technologies.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { listTechnologiesQuerySchema } from "../validators/schemas.js";

const router = express.Router();

router.get("/", validate(listTechnologiesQuerySchema, "query"), listTechnologies);

export default router;
