const express = require("express");
const prisma = require("../lib/prisma");
const { authenticate, authorize } = require("../middleware/auth");
const { sendBookingEmail } = require("../lib/mailer");

const router = express.Router();

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function toHHMM(dateObj) {
  const h = String(dateObj.getHours()).padStart(2, "0");
  const m = String(dateObj.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

function formatIST(dateObj) {
  return dateObj.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
}

function parseStartDateTime(date, time) {
  if (
    typeof date !== "string" || !DATE_REGEX.test(date) ||
    typeof time !== "string" || !TIME_REGEX.test(time)
  ) {
    return null;
  }

  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  const dt = new Date(year, month - 1, day, hours, minutes, 0, 0);

  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }

  return dt;
}

const bookingInclude = {
  customer: { select: { id: true, name: true, email: true } },
  provider: { select: { id: true, name: true, email: true } },
  service: { select: { id: true, name: true, durationMinutes: true, price: true } },
};

// GET /bookings (Protected — role-based filtering)
router.get("/", authenticate, async (req, res) => {
  try {
    let where = {};

    if (req.user.role === "CUSTOMER") {
      where = { customerId: req.user.userId };
    } else if (req.user.role === "PROVIDER") {
      where = { providerId: req.user.userId };
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: bookingInclude,
      orderBy: { startTime: "asc" },
    });

    res.json(bookings);
  } catch (err) {
    console.error("Get bookings error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// GET /bookings/:id (Protected — ownership check)
router.get("/:id", authenticate, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid booking id" });
    }

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: bookingInclude,
    });

    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const isOwner =
      booking.customerId === req.user.userId ||
      booking.providerId === req.user.userId;

    if (!isOwner && req.user.role !== "ADMIN") {
      return res.status(403).json({ message: "Access denied" });
    }

    res.json(booking);
  } catch (err) {
    console.error("Get booking error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// POST /bookings (Protected — CUSTOMER or ADMIN)
router.post("/", authenticate, authorize("CUSTOMER", "ADMIN"), async (req, res) => {
  try {
    const { serviceId, date, time, notes } = req.body || {};

    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      return res.status(400).json({ message: "Valid serviceId is required" });
    }

    const startTime = parseStartDateTime(date, time);
    if (!startTime) {
      return res.status(400).json({
        message: "Valid date (YYYY-MM-DD) and time (HH:MM) are required",
      });
    }

    if (startTime <= new Date()) {
      return res.status(400).json({ message: "Cannot book a time slot in the past" });
    }

    const service = await prisma.service.findFirst({
      where: { id: serviceId, isActive: true },
    });
    if (!service) {
      return res.status(404).json({ message: "Service not found or inactive" });
    }

    if (service.providerId === req.user.userId) {
      return res.status(400).json({ message: "You cannot book your own service" });
    }

    const endTime = new Date(startTime.getTime() + service.durationMinutes * 60 * 1000);

    if (
      endTime.getFullYear() !== startTime.getFullYear() ||
      endTime.getMonth() !== startTime.getMonth() ||
      endTime.getDate() !== startTime.getDate()
    ) {
      return res.status(400).json({ message: "Booking cannot cross midnight" });
    }

    const dayOfWeek = startTime.getDay();
    const startHHMM = toHHMM(startTime);
    const endHHMM = toHHMM(endTime);

    const availabilitySlots = await prisma.availability.findMany({
      where: {
        providerId: service.providerId,
        dayOfWeek,
        isActive: true,
      },
    });

    const fitsAvailability = availabilitySlots.some(
      (slot) => startHHMM >= slot.startTime && endHHMM <= slot.endTime
    );

    if (!fitsAvailability) {
      return res.status(400).json({
        message: "Provider is not available at the selected day or time",
      });
    }

    const booking = await prisma.$transaction(
      async (tx) => {
        const overlappingBooking = await tx.booking.findFirst({
          where: {
            providerId: service.providerId,
            status: { in: ["PENDING", "CONFIRMED"] },
            startTime: { lt: endTime },
            endTime: { gt: startTime },
          },
        });

        if (overlappingBooking) {
          const conflictErr = new Error("This time slot is already booked");
          conflictErr.statusCode = 409;
          throw conflictErr;
        }

        return tx.booking.create({
          data: {
            customerId: req.user.userId,
            providerId: service.providerId,
            serviceId: service.id,
            startTime,
            endTime,
            status: "CONFIRMED",
            notes: typeof notes === "string" ? notes.trim() : null,
          },
          include: bookingInclude,
        });
      },
      { isolationLevel: "Serializable" }
    );

    // Send confirmation emails OUTSIDE the DB transaction
    const formattedTime = formatIST(booking.startTime);

    await Promise.allSettled([
      sendBookingEmail({
        bookingId: booking.id,
        to: booking.customer.email,
        subject: `Booking Confirmed: ${booking.service.name}`,
        text: `Hi ${booking.customer.name}, your booking for ${booking.service.name} with ${booking.provider.name} is confirmed for ${formattedTime} IST. (Booking #${booking.id})`,
      }),
      sendBookingEmail({
        bookingId: booking.id,
        to: booking.provider.email,
        subject: `New Booking: ${booking.service.name}`,
        text: `Hi ${booking.provider.name}, ${booking.customer.name} booked ${booking.service.name} for ${formattedTime} IST. (Booking #${booking.id})`,
      }),
    ]);

    res.status(201).json({
      message: "Booking confirmed successfully!",
      booking,
    });
  } catch (err) {
    if (err.statusCode === 409 || err.code === "P2034" || err.meta?.code === "23P01") {
      return res.status(409).json({
        message: "This time slot is already booked",
      });
    }
    console.error("Create booking error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// PATCH /bookings/:id/cancel (Protected — customer, provider, or ADMIN)
router.patch("/:id/cancel", authenticate, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid booking id" });
    }

    const booking = await prisma.booking.findUnique({ where: { id } });
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const isOwner =
      booking.customerId === req.user.userId ||
      booking.providerId === req.user.userId;

    if (!isOwner && req.user.role !== "ADMIN") {
      return res.status(403).json({ message: "Access denied" });
    }

    if (booking.status === "CANCELLED" || booking.status === "COMPLETED") {
      return res.status(400).json({
        message: `Cannot cancel a booking that is already ${booking.status}`,
      });
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: { status: "CANCELLED" },
      include: bookingInclude,
    });

    // Send cancellation emails OUTSIDE the DB update
    const formattedTime = formatIST(updated.startTime);

    await Promise.allSettled([
      sendBookingEmail({
        bookingId: updated.id,
        to: updated.customer.email,
        subject: `Booking Cancelled: ${updated.service.name}`,
        text: `Hi ${updated.customer.name}, your booking #${updated.id} for ${updated.service.name} on ${formattedTime} IST has been cancelled.`,
      }),
      sendBookingEmail({
        bookingId: updated.id,
        to: updated.provider.email,
        subject: `Booking Cancelled: ${updated.service.name}`,
        text: `Hi ${updated.provider.name}, booking #${updated.id} (${updated.service.name}) on ${formattedTime} IST was cancelled.`,
      }),
    ]);

    res.json({
      message: "Booking cancelled successfully",
      booking: updated,
    });
  } catch (err) {
    console.error("Cancel booking error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

module.exports = router;