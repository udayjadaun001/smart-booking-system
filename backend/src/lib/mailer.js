const nodemailer = require("nodemailer");
const prisma = require("./prisma");

let cachedTransporter = null;

async function getTransporter() {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  // Production / real SMTP if configured in .env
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

  // Local dev: auto-create free Ethereal test mailbox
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

// Generic email sender (reused for password resets, etc.)
async function sendEmail({ to, subject, text }) {
  try {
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
    return { sent: true, previewUrl };
  } catch (err) {
    console.error(`Failed to send email to ${to}:`, err.message);
    return { sent: false, error: err.message };
  }
}



// Failure-safe: logs notification in DB and NEVER throws (booking stays confirmed!)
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
    const transporter = await getTransporter();
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || '"Smart Booking System" <no-reply@smartbooking.local>',
      to,
      subject,
      text,
    });

    await prisma.notification.update({
      where: { id: notification.id },
      data: { status: "SENT", sentAt: new Date() },
    });

    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log(`Email preview for ${to}: ${previewUrl}`);
    }
  } catch (err) {
    console.error(`Failed to send email to ${to}:`, err.message);

    await prisma.notification.update({
      where: { id: notification.id },
      data: { status: "FAILED", error: err.message },
    });
  }
}

module.exports = { sendBookingEmail, sendEmail };