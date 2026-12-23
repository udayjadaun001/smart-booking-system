const cron = require("node-cron");
const prisma = require("../lib/prisma");
const { sendBookingEmail } = require("../lib/mailer");

function formatIST(dateObj) {
  return dateObj.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
}

async function runReminderJob() {
  const hoursBefore = Number(process.env.REMINDER_HOURS_BEFORE) || 2;
  const minAgeMinutes = Number(process.env.REMINDER_MIN_AGE_MINUTES) || 30;
  const now = new Date();
  const windowEnd = new Date(now.getTime() + hoursBefore * 60 * 60 * 1000);
  const maxCreatedAt = new Date(now.getTime() - minAgeMinutes * 60 * 1000);

  const upcomingBookings = await prisma.booking.findMany({
    where: {
      status: "CONFIRMED",
      reminderSentAt: null,
      startTime: {
        gt: now,
        lte: windowEnd,
      },
      createdAt: {
        lte: maxCreatedAt, // Skip brand-new bookings (confirmation email just went out!)
      },
    },
    
    include: {
      customer: { select: { name: true, email: true } },
      provider: { select: { name: true, email: true } },
      service: { select: { name: true } },
    },
  });

  let processed = 0;

  for (const booking of upcomingBookings) {
    // Atomic claim: prevents duplicate reminders even if 2 servers run cron together!
    const claimed = await prisma.booking.updateMany({
      where: {
        id: booking.id,
        reminderSentAt: null,
      },
      data: {
        reminderSentAt: new Date(),
      },
    });

    if (claimed.count === 0) continue;

    const formattedTime = formatIST(booking.startTime);

    await Promise.allSettled([
      sendBookingEmail({
        bookingId: booking.id,
        to: booking.customer.email,
        subject: `Reminder: ${booking.service.name} upcoming`,
        text: `Hi ${booking.customer.name}, friendly reminder for your upcoming ${booking.service.name} with ${booking.provider.name} at ${formattedTime} IST. (Booking #${booking.id})`,
      }),
      sendBookingEmail({
        bookingId: booking.id,
        to: booking.provider.email,
        subject: `Reminder: Upcoming ${booking.service.name}`,
        text: `Hi ${booking.provider.name}, reminder that ${booking.customer.name} has ${booking.service.name} scheduled at ${formattedTime} IST. (Booking #${booking.id})`,
      }),
    ]);

    processed += 1;
  }

  console.log(`[ReminderJob] Processed ${processed} upcoming booking(s).`);
  return { processed, windowHours: hoursBefore };
}

function startReminderCron() {
  // Runs every 5 minutes
  cron.schedule("*/5 * * * *", () => {
    runReminderJob().catch((err) => {
      console.error("[ReminderJob] Error:", err.message);
    });
  });
  console.log("Reminder cron scheduled (every 5 minutes)");
}

module.exports = { runReminderJob, startReminderCron };