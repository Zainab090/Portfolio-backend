const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465, // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return transporter;
}

/**
 * Sends a notification email when a new contact message arrives.
 * Failure to send does NOT throw - we never want an email outage
 * to block saving the message to the database.
 */
async function sendContactNotification({ name, email, subject, message }) {
  try {
    const t = getTransporter();

    await t.sendMail({
      from: `"Portfolio Contact Form" <${process.env.SMTP_USER}>`,
      to: process.env.NOTIFY_EMAIL,
      replyTo: email,
      subject: `New portfolio message: ${subject || '(no subject)'}`,
      text: `From: ${name} <${email}>\n\nSubject: ${subject || '(no subject)'}\n\n${message}`,
      html: `
        <div style="font-family: sans-serif; line-height: 1.6;">
          <h2>New contact form submission</h2>
          <p><strong>Name:</strong> ${escapeHtml(name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(email)}</p>
          <p><strong>Subject:</strong> ${escapeHtml(subject || '(no subject)')}</p>
          <p><strong>Message:</strong></p>
          <p style="white-space: pre-wrap; background:#f4f4f4; padding:12px; border-radius:6px;">${escapeHtml(message)}</p>
        </div>
      `,
    });

    return true;
  } catch (err) {
    console.error('[email] failed to send notification:', err.message);
    return false;
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = { sendContactNotification };
