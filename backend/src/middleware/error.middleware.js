import { AppError } from "../utils/AppError.js";

export function notFoundHandler(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, "NOT_FOUND"));
}

export function errorHandler(err, req, res, _next) {
  // Handle malformed JSON bodies
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "Malformed JSON request body",
      },
    });
  }

  // Handle Multer upload errors
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      error: {
        code: "FILE_TOO_LARGE",
        message: "Uploaded file exceeds the maximum allowed size",
      },
    });
  }

  if (err?.code === "LIMIT_UNEXPECTED_FILE") {
    return res.status(400).json({
      error: {
        code: "UNEXPECTED_FILE_FIELD",
        message: "Unexpected file upload field",
      },
    });
  }

  // Handle known PostgreSQL error codes without leaking SQL details
  if (err?.code === "23505") {
    return res.status(409).json({
      error: {
        code: "CONFLICT",
        message: "A record with this unique value already exists",
      },
    });
  }

  if (err?.code === "23503") {
    return res.status(400).json({
      error: {
        code: "INVALID_REFERENCE",
        message: "Referenced record does not exist",
      },
    });
  }

  if (err?.code === "22P02") {
    return res.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: "Invalid input syntax",
      },
    });
  }

  if (err instanceof AppError || err?.isOperational) {
    const payload = {
      error: {
        code: err.code || "ERROR",
        message: err.message,
      },
    };
    if (err.details) {
      payload.error.details = err.details;
    }
    return res.status(err.statusCode).json(payload);
  }

  console.error("[error]", {
    method: req.method,
    url: req.originalUrl,
    message: err?.message,
  });

  return res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected internal error occurred",
    },
  });
}
