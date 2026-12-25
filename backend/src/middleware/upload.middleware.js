import multer from "multer";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { ALLOWED_IMAGE_MIME_TYPES } from "../utils/image.js";

const storage = multer.memoryStorage();

export const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024;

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
        ));
    }

    return cb(null, true);
  },
});

export function uploadSingleImage(fieldName = "image") {
  return uploader.single(fieldName);
}

const pdfUploader = multer({
  storage,

  limits: {
    fileSize: MAX_RESUME_SIZE_BYTES,
    files: 1,
    fields: 0,
    parts: 1,
  },

  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype !== "application/pdf" ||
      !file.originalname.toLowerCase().endsWith(".pdf")
    ) {
      return cb(
        new AppError(
          400,
          "Only PDF files are allowed",
          "INVALID_PDF_TYPE"
        ));
    }

    return cb(null, true);
  },
});

export function uploadSinglePdf(fieldName = "resume") {
  return pdfUploader.single(fieldName);
}
