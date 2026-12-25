import multer from "multer";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { ALLOWED_IMAGE_MIME_TYPES } from "../utils/image.js";

const storage = multer.memoryStorage();

const uploader = multer({
  storage,
  limits: {
    fileSize: env.maxUploadSizeBytes,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new AppError(
          400,
          "Unsupported image MIME type. Allowed: PNG, JPEG, GIF, WebP",
          "INVALID_IMAGE_TYPE"
        )
      );
    }
    return cb(null, true);
  },
});

export function uploadSingleImage(fieldName = "image") {
  return uploader.single(fieldName);
}
