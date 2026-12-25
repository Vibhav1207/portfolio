import express from "express";
import {
  createComment,
  likeComment,
  listPublicComments,
} from "../controllers/comments.controller.js";
import { publicWriteRateLimiter } from "../middleware/rate-limit.middleware.js";
import { uploadSingleImage } from "../middleware/upload.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  createCommentSchema,
  idParamSchema,
  paginationQuerySchema,
} from "../validators/schemas.js";

const router = express.Router();

router.get("/", validate(paginationQuerySchema, "query"), listPublicComments);
router.post(
  "/",
  publicWriteRateLimiter,
  uploadSingleImage("image"),
  validate(createCommentSchema, "body"),
  createComment
);
router.post(
  "/:id/like",
  publicWriteRateLimiter,
  validate(idParamSchema, "params"),
  likeComment
);

export default router;
