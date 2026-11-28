import dotenv from 'dotenv';
import nodemailer from 'nodemailer';

dotenv.config();

const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;

export const mailConfigured = Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS);

const transporter = mailConfigured
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT || 587),
      secure: SMTP_SECURE === 'true' || Number(SMTP_PORT) === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    })
  : null;

export async function sendMail({ to, subject, text, html }) {
  if (!transporter) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SMTP is not configured');
    }
    // Development fallback: no SMTP credentials, so print the email instead of sending it.
    console.log(`\n[mailer] SMTP not configured. Email to ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  await transporter.sendMail({
    from: MAIL_FROM || `RoyalStays <${SMTP_USER}>`,
    to,
    subject,
    text,
    html,
  });
}
