import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import { requestLogger } from "./middleware/logger.middleware.js";
import { globalRateLimiter } from "./middleware/rate-limit.middleware.js";
import adminRoutes from "./routes/admin.routes.js";
import authRoutes from "./routes/auth.routes.js";
import certificateRoutes from "./routes/certificates.routes.js";
import commentRoutes from "./routes/comments.routes.js";
import contactRoutes from "./routes/contact.routes.js";
import dojoRoutes from "./routes/dojo.routes.js";
import healthRoutes from "./routes/health.routes.js";
import portfolioRoutes from "./routes/portfolio.routes.js";
import projectRoutes from "./routes/projects-routes.js";
import technologyRoutes from "./routes/technologies.routes.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");

  if (env.trustProxy) {
    app.set("trust proxy", 1);
  }

  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin", }, }));

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }

        return callback(null, false);
      },

      credentials: true,
    }));

  app.use(requestLogger);
  app.use(globalRateLimiter);

  app.use(express.json({
    limit: "1mb",
  }));

  app.use(express.urlencoded({
    extended: false,
    limit: "1mb",
  }));

  app.use(cookieParser());

  if (env.storageDriver === "local") {
    app.use(
      env.uploadPublicPrefix,

      express.static(env.uploadDir, {
        dotfiles: "deny",
        index: false,
        maxAge: "7d",

        setHeaders(res, filePath) {
          res.setHeader(
            "X-Content-Type-Options",
            "nosniff");

          if (filePath.toLowerCase().endsWith(".pdf")) {
            res.setHeader("Content-Type", "application/pdf");

            res.setHeader(
              "Content-Disposition",
              'attachment; filename="Vibhav-Patel-Resume.pdf"');
          }
        },
      }));
  }

  app.use("/api", healthRoutes);
  app.use("/api", portfolioRoutes);

  app.use("/api/projects", projectRoutes);
  app.use("/api/technologies", technologyRoutes);
  app.use("/api/certificates", certificateRoutes);
  app.use("/api/comments", commentRoutes);
  app.use("/api/contact", contactRoutes);
  app.use("/api/dojo", dojoRoutes);

  app.use("/api/auth", authRoutes);
  app.use("/api/admin", adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
