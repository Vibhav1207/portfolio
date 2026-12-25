import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { detectImageType } from "../utils/image.js";

const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024;

const ALLOWED_FOLDERS = new Set([
  "projects",
  "features",
  "certificates",
  "comments",
  "profile",
  "resumes",
  "technologies",
]);

function normalizeFolder(folder) {
  const safe = String(folder || "projects")
    .toLowerCase()
    .trim();

  if (!ALLOWED_FOLDERS.has(safe)) {
    throw new AppError(
      400,
      "Invalid upload folder",
      "INVALID_UPLOAD_FOLDER");
  }

  return safe;
}

function generateSafeFilename(ext) {
  return `${crypto.randomUUID()}.${ext}`;
}

function resolveLocalPath(relativeKey) {
  const normalized = path.posix
    .normalize(relativeKey)
    .replace(/^(\.\.(\/|\\|$))+/, "");

  const fullPath = path.resolve(
    env.uploadDir,
    normalized);

  const rootWithSep = env.uploadDir.endsWith(path.sep) ? env.uploadDir : env.uploadDir + path.sep;

  if (!fullPath.startsWith(rootWithSep)) {
    throw new AppError(
      400,
      "Invalid file path",
      "INVALID_FILE_PATH");
  }

  return fullPath;
}

let s3ClientInstance = null;

function getS3Client() {
  if (!env.aws.region || !env.aws.s3Bucket) {
    throw new AppError(
      500,
      "S3 storage is not properly configured",
      "STORAGE_CONFIG_ERROR");
  }

  if (!s3ClientInstance) {
    s3ClientInstance = new S3Client({
      region: env.aws.region,
    });
  }

  return s3ClientInstance;
}

function getS3BaseUrl() {
  const baseUrl = env.aws.s3PublicUrl
    ? env.aws.s3PublicUrl
    : `https://${env.aws.s3Bucket}.s3.${env.aws.region}.amazonaws.com`;

  return baseUrl.replace(/\/+$/, "");
}

async function storeFile(buffer, folder, ext, mimeType, contentDisposition) {
  const safeFolder = normalizeFolder(folder);

  const filename = generateSafeFilename(ext);

  const key = `${safeFolder}/${filename}`;

  if (env.storageDriver === "s3") {
    const client = getS3Client();

    await client.send(
      new PutObjectCommand({
        Bucket: env.aws.s3Bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
        CacheControl: "public, max-age=31536000, immutable",
        ...(contentDisposition
          ? { ContentDisposition: contentDisposition }
          : {}),
      }));

    return {
      key,
      url: `${getS3BaseUrl()}/${key}`,
      mimeType,
      size: buffer.length,
    };
  }

  const fullPath = resolveLocalPath(key);

  await fs.mkdir(path.dirname(fullPath), {
    recursive: true,
  });

  await fs.writeFile(fullPath, buffer);

  return {
    key,
    url: `${env.uploadPublicPrefix}/${key}`,
    mimeType,
    size: buffer.length,
  };
}

export async function saveImage(file, folder) {
  if (
    !file ||
    !Buffer.isBuffer(file.buffer) ||
    file.buffer.length === 0
  ) {
    throw new AppError(
      400,
      "No image file provided",
      "FILE_REQUIRED");
  }

  if (file.buffer.length > env.maxUploadSizeBytes) {
    throw new AppError(
      413,
      `Image exceeds maximum size of ${Math.round(
        env.maxUploadSizeBytes / (1024 * 1024)
      )}MB`,
      "FILE_TOO_LARGE");
  }

  const detected = detectImageType(file.buffer);

  if (!detected) {
    throw new AppError(
      400,
      "Invalid image content. Allowed formats: PNG, JPEG, GIF, WebP",
      "INVALID_IMAGE_TYPE");
  }

  return storeFile(
    file.buffer,
    folder,
    detected.ext,
    detected.mime);
}

export async function saveResume(file) {
  if (
    !file ||
    !Buffer.isBuffer(file.buffer) ||
    file.buffer.length === 0
  ) {
    throw new AppError(
      400,
      "No resume PDF provided",
      "FILE_REQUIRED");
  }

  if (file.buffer.length > MAX_RESUME_SIZE_BYTES) {
    throw new AppError(
      413,
      "Resume exceeds the maximum size of 5 MB",
      "FILE_TOO_LARGE");
  }

  const header = file.buffer
    .subarray(0, 8)
    .toString("ascii");

  const validHeader =
    /^%PDF-(?:1\.[0-7]|2\.0)$/.test(header);

  const footer = file.buffer
    .subarray(Math.max(0, file.buffer.length - 1024))
    .toString("latin1");

  const validFooter =
    /%%EOF[\s\x00]*$/.test(footer);

  if (!validHeader || !validFooter) {
    throw new AppError(
      400,
      "Invalid PDF file content",
      "INVALID_PDF_TYPE");
  }

  return storeFile(
    file.buffer,
    "resumes",
    "pdf",
    "application/pdf",
    'attachment; filename="Vibhav-Patel-Resume.pdf"');
}

export async function deleteImageByUrl(imageUrl) {
  if (!imageUrl || typeof imageUrl !== "string") {
    return;
  }

  try {
    if (env.storageDriver === "s3") {
      const baseUrl = getS3BaseUrl();

      if (!imageUrl.startsWith(`${baseUrl}/`)) {
        return;
      }

      const key = imageUrl.slice(baseUrl.length + 1);

      const client = getS3Client();

      await client.send(
        new DeleteObjectCommand({
          Bucket: env.aws.s3Bucket,
          Key: key,
        }));

      return;
    }

    const prefix = `${env.uploadPublicPrefix}/`;

    if (!imageUrl.startsWith(prefix)) {
      return;
    }

    const relativeKey = imageUrl.slice(prefix.length);

    const fullPath = resolveLocalPath(relativeKey);

    await fs.unlink(fullPath);
  } catch (error) {
    if (error?.code !== "ENOENT") {
      console.warn("[storage] Failed to delete old file:", error.message);
    }
  }
}

export async function deleteResumeByUrl(resumeUrl) {
  if (!resumeUrl || typeof resumeUrl !== "string") {
    return;
  }

  const baseUrl =
    env.storageDriver === "s3" ? getS3BaseUrl() : env.uploadPublicPrefix;

  const prefix = `${baseUrl}/`;

  if (!resumeUrl.startsWith(prefix)) {
    return;
  }

  const key = resumeUrl.slice(prefix.length);

  const ownedResumePattern =
    /^resumes\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/i;

  if (!ownedResumePattern.test(key)) {
    return;
  }

  await deleteImageByUrl(resumeUrl);
}
