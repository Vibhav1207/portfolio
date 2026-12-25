import { withTransaction } from "../config/db.js";
import { saveResume, deleteResumeByUrl } from "../services/storage.service.js";

export async function uploadProfileResume(req, res, next) {
    try {
        const saved = await saveResume(req.file);

        const previousResume = await withTransaction(
            async (client) => {
                await client.query(
                    `INSERT INTO portfolio_profile (id)
           VALUES (1)
           ON CONFLICT (id) DO NOTHING`);

                const existing = await client.query(
                    `SELECT resume_url
           FROM portfolio_profile
           WHERE id = 1
           FOR UPDATE`);

                const oldResumeUrl =
                    existing.rows[0]?.resume_url || null;

                await client.query(
                    `UPDATE portfolio_profile
           SET resume_url = $1,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = 1`,
                    [saved.url]);

                return oldResumeUrl;
            });

        if (previousResume && previousResume !== saved.url) {
            await deleteResumeByUrl(previousResume);
        }

        return res.status(200).json({ message: "Resume uploaded successfully", resumeUrl: saved.url, media: saved });
    } catch (error) {
        return next(error);
    }
}
