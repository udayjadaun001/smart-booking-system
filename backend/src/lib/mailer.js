const nodemailer = require("nodemailer");
const prisma = require("./prisma");

let cachedTransporter = null;

async function getTransporter() {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  if (process.env.SMTP_HOST) {
    const port = Number(process.env.SMTP_PORT) || 587;
    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    return cachedTransporter;
  }

  const testAccount = await nodemailer.createTestAccount();
  console.log("Using Ethereal test email account:", testAccount.user);

  cachedTransporter = nodemailer.createTransport({
    host: testAccount.smtp.host,
    port: testAccount.smtp.port,
    secure: testAccount.smtp.secure,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });

  return cachedTransporter;
}

// Low-level dispatcher: Brevo HTTPS (Render-safe) -> SMTP (local) -> Ethereal
async function dispatchEmail({ to, subject, text }) {
  if (process.env.BREVO_API_KEY) {
    const senderEmail = process.env.BREVO_SENDER_EMAIL || process.env.SMTP_USER;
    if (!senderEmail) {
      throw new Error("BREVO_SENDER_EMAIL is required when BREVO_API_KEY is set");
    }

    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": process.env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: "Smart Booking System", email: senderEmail },
        to: [{ email: to }],
        subject,
        textContent: text,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Brevo API error (${res.status}): ${errBody}`);
    }

    return { previewUrl: null };
  }

  const transporter = await getTransporter();
  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM || '"Smart Booking System" <no-reply@smartbooking.local>',
    to,
    subject,
    text,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) {
    console.log(`Email preview for ${to}: ${previewUrl}`);
  }
  return { previewUrl };
}

// Generic email sender (password reset, etc.)
async function sendEmail({ to, subject, text }) {
  try {
    const { previewUrl } = await dispatchEmail({ to, subject, text });
    return { sent: true, previewUrl };
  } catch (err) {
    console.error(`Failed to send email to ${to}:`, err.message);
    return { sent: false, error: err.message };
  }
}

// Booking notification sender (audits in PostgreSQL notifications table)
async function sendBookingEmail({ bookingId, to, subject, text }) {
  const notification = await prisma.notification.create({
    data: {
      bookingId,
      channel: "EMAIL",
      recipient: to,
      message: text,
      status: "PENDING",
    },
  });

  try {
    await dispatchEmail({ to, subject, text });

    await prisma.notification.update({
      where: { id: notification.id },
      data: { status: "SENT", sentAt: new Date() },
    });
  } catch (err) {
    console.error(`Failed to send email to ${to}:`, err.message);

    await prisma.notification.update({
      where: { id: notification.id },
      data: { status: "FAILED", error: err.message },
    });
  }
}

module.exports = { sendBookingEmail, sendEmail };