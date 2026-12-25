import { pool } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { detectImageType } from "../utils/image.js";
import { saveImage, deleteImageByUrl } from "../services/storage.service.js";

const MAX_ICON_SIZE = 1024 * 1024;

const ALLOWED_ICON_TYPES = new Set([
    "image/png",
    "image/jpeg",
    "image/webp",
]);

export async function uploadTechnologyIcon(req, res, next) {
    try {
        const { id } = req.validated.params;

        const file = req.file;

        if (!file || !Buffer.isBuffer(file.buffer)) {
            throw new AppError(
                400,
                "No icon file provided",
                "FILE_REQUIRED");
        }

        if (file.buffer.length > MAX_ICON_SIZE) {
            throw new AppError(
                413,
                "Technology icon must not exceed 1 MB",
                "FILE_TOO_LARGE");
        }

        const detected = detectImageType(file.buffer);

        if (
            !detected ||
            !ALLOWED_ICON_TYPES.has(detected.mime) ||
            detected.mime !== file.mimetype
        ) {
            throw new AppError(
                400,
                "Only PNG, JPEG and WebP icons are allowed",
                "INVALID_ICON_TYPE");
        }

        const existing = await pool.query(
            "SELECT id FROM technologies WHERE id = $1",
            [id]);

        if (existing.rows.length === 0) {
            throw new AppError(
                404,
                "Technology not found",
                "TECHNOLOGY_NOT_FOUND");
        }

        const saved = await saveImage(
            file,
            "technologies");

        const updated = await pool.query(
            `UPDATE technologies
       SET icon_url = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING id`,

            [saved.url, id]);

        if (updated.rows.length === 0) {
            await deleteImageByUrl(saved.url);

            throw new AppError(
                404,
                "Technology not found",
                "TECHNOLOGY_NOT_FOUND");
        }

        return res.status(200).json({ message: "Technology icon uploaded successfully", iconUrl: saved.url, media: saved });
    } catch (error) {
        return next(error);
    }
}
