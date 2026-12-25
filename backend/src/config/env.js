import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, "../..");

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === "") return fallback;
  return value === "true" || value === "1";
}

function parseNumber(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  isProd: (process.env.NODE_ENV || "development") === "production",
  port: parseNumber(process.env.PORT, 5000),
  trustProxy: parseBoolean(process.env.TRUST_PROXY, false),

  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),

  sessionCookieName: process.env.SESSION_COOKIE_NAME || "cb_session",
  sessionTtlHours: parseNumber(process.env.SESSION_TTL_HOURS, 24),
  cookieSecure: parseBoolean(
    process.env.COOKIE_SECURE,
    (process.env.NODE_ENV || "development") === "production"
  ),
  cookieSameSite: process.env.COOKIE_SAME_SITE || "lax",
  appSecret: process.env.APP_SECRET || "dev-only-change-in-production",

  storageDriver: (process.env.STORAGE_DRIVER || "local").toLowerCase(),
  uploadDir: path.resolve(
    backendRoot,
    process.env.UPLOAD_DIR || "uploads"
  ),
  uploadPublicPrefix: process.env.UPLOAD_PUBLIC_PREFIX || "/uploads",
  maxUploadSizeBytes: parseNumber(process.env.MAX_UPLOAD_SIZE_MB, 5) * 1024 * 1024,

  aws: {
    region: process.env.AWS_REGION || "",
    s3Bucket: process.env.AWS_S3_BUCKET || "",
    s3PublicUrl: (process.env.AWS_S3_PUBLIC_URL || "").replace(/\/+$/, ""),
  },

  smtp: {
    host: process.env.SMTP_HOST || "",
    port: parseNumber(process.env.SMTP_PORT, 587),
    secure: parseBoolean(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || "",
    notifyTo: process.env.CONTACT_NOTIFY_EMAIL || "",
  },
};
