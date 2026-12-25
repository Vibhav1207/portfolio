import express from "express";
import { submitContact } from "../controllers/contact.controller.js";
import { publicWriteRateLimiter } from "../middleware/rate-limit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { createContactSchema } from "../validators/schemas.js";

const router = express.Router();

router.post(
  "/",
  publicWriteRateLimiter,
  validate(createContactSchema, "body"),
  submitContact
);

export default router;
