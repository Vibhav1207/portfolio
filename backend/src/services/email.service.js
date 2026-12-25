import nodemailer from "nodemailer";
import { env } from "../config/env.js";

let transporter = null;

function isSmtpConfigured() {
  return Boolean(
    env.smtp.host && env.smtp.from && env.smtp.notifyTo
  );
}

function getTransporter() {
  if (!isSmtpConfigured()) return null;
  if (!transporter) {
    const auth =
      env.smtp.user && env.smtp.pass
        ? { user: env.smtp.user, pass: env.smtp.pass }
        : undefined;

    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth,
    });
  }
  return transporter;
}

export async function sendContactNotification(contact) {
  const client = getTransporter();
  if (!client) {
    return { sent: false, skipped: true };
  }

  try {
    await client.sendMail({
      from: env.smtp.from,
      to: env.smtp.notifyTo,
      replyTo: contact.email,
      subject: `[Portfolio Contact] ${contact.subject}`,
      text: [
        `New contact message received:`,
        ``,
        `Name: ${contact.name}`,
        `Email: ${contact.email}`,
        `Subject: ${contact.subject}`,
        ``,
        contact.message,
      ].join("\n"),
    });
    return { sent: true, skipped: false };
  } catch (error) {
    console.error("[email] Failed to send contact notification:", error.message);
    return { sent: false, skipped: false };
  }
}
