import { pool } from "../config/db.js";
import { sendContactNotification } from "../services/email.service.js";
import { toCamelCase } from "../utils/case.js";

export async function submitContact(req, res, next) {
  try {
    const { name, email, subject, message } = req.validated.body;

    const result = await pool.query(
      `INSERT INTO contact_messages (name, email, subject, message)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, subject, status, created_at`,
      [name, email, subject, message]
    );

    const saved = result.rows[0];
    const mailResult = await sendContactNotification({
      name,
      email,
      subject,
      message,
    });

    if (mailResult.sent) {
      await pool.query(
        "UPDATE contact_messages SET notification_sent = TRUE WHERE id = $1",
        [saved.id]
      );
    }

    return res.status(201).json({
      message: "Message received successfully",
      contact: toCamelCase({
        ...saved,
        notification_sent: mailResult.sent,
      }),
    });
  } catch (error) {
    return next(error);
  }
}
