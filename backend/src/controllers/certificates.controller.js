import { pool } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { toCamelCase } from "../utils/case.js";

export async function listCertificates(_req, res, next) {
  try {
    const result = await pool.query(
      `SELECT *
       FROM certificates
       ORDER BY featured DESC, display_order ASC, issue_date DESC, id DESC`
    );

    return res.status(200).json({
      certificates: toCamelCase(result.rows),
    });
  } catch (error) {
    return next(error);
  }
}

export async function getCertificateById(req, res, next) {
  try {
    const { id } = req.validated.params;
    const result = await pool.query("SELECT * FROM certificates WHERE id = $1", [id]);

    if (result.rows.length === 0) {
      return next(new AppError(404, "Certificate not found", "CERTIFICATE_NOT_FOUND"));
    }

    return res.status(200).json({
      certificate: toCamelCase(result.rows[0]),
    });
  } catch (error) {
    return next(error);
  }
}
