const express = require("express");
const prisma = require("../lib/prisma");
const { authenticate, authorize } = require("../middleware/auth");
const { runReminderJob } = require("../jobs/reminderJob");


const router = express.Router();

// Protect EVERY route in this file: must be logged in AND role === ADMIN
router.use(authenticate, authorize("ADMIN"));

const ALLOWED_STATUSES = ["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"];

// GET /admin/stats (Dashboard summary cards — parallel queries!)
router.get("/stats", async (req, res) => {
  try {
    const [
      totalUsers,
      totalProviders,
      totalCustomers,
      totalServices,
      totalBookings,
      confirmedBookings,
      cancelledBookings,
      failedNotifications,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: { name: "PROVIDER" } } }),
      prisma.user.count({ where: { role: { name: "CUSTOMER" } } }),
      prisma.service.count({ where: { isActive: true } }),
      prisma.booking.count(),
      prisma.booking.count({ where: { status: "CONFIRMED" } }),
      prisma.booking.count({ where: { status: "CANCELLED" } }),
      prisma.notification.count({ where: { status: "FAILED" } }),
    ]);

    res.json({
      totalUsers,
      totalProviders,
      totalCustomers,
      totalServices,
      totalBookings,
      confirmedBookings,
      cancelledBookings,
      failedNotifications,
    });
  } catch (err) {
    console.error("Admin stats error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// GET /admin/users (never exposes passwordHash)
router.get("/users", async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: { select: { name: true } },
        createdAt: true,
      },
      orderBy: { id: "asc" },
    });

    res.json(
      users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role.name,
        createdAt: u.createdAt,
      }))
    );
  } catch (err) {
    console.error("Admin users error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// GET /admin/bookings (optional filter: ?status=CONFIRMED)
router.get("/bookings", async (req, res) => {
  try {
    const where = {};

    if (req.query.status) {
      const status = String(req.query.status).toUpperCase();
      if (!ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({ message: "Invalid booking status filter" });
      }
      where.status = status;
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true, email: true } },
        provider: { select: { id: true, name: true, email: true } },
        service: { select: { id: true, name: true, durationMinutes: true, price: true } },
      },
      orderBy: { startTime: "desc" },
    });

    res.json(bookings);
  } catch (err) {
    console.error("Admin bookings error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// GET /admin/notifications (optional filter: ?status=FAILED)
router.get("/notifications", async (req, res) => {
  try {
    const where = {};
    if (req.query.status) {
      const status = String(req.query.status).toUpperCase();
      if (!["PENDING", "SENT", "FAILED"].includes(status)) {
        return res.status(400).json({ message: "Invalid notification status filter" });
      }
      where.status = status;
    }

    const notifications = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    res.json(notifications);
  } catch (err) {
    console.error("Admin notifications error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// PATCH /admin/bookings/:id/status
router.patch("/bookings/:id/status", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid booking id" });
    }

    const status = typeof req.body?.status === "string"
      ? req.body.status.toUpperCase()
      : "";

    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}`,
      });
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: { status },
    });

    res.json({ message: "Booking status updated", booking: updated });
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ message: "Booking not found" });
    }
    if (err.code === "P2034" || err.meta?.code === "23P01" || String(err.message).includes("no_overlapping_active_bookings")) {
      return res.status(409).json({
        message: "Cannot confirm booking: slot overlaps with another active booking",
      });
    }
    console.error("Admin update status error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});


// POST /admin/reminders/run (Manual trigger for testing/ops)
router.post("/reminders/run", async (req, res) => {
  try {
    const result = await runReminderJob();
    res.json({ message: "Reminder job executed", ...result });
  } catch (err) {
    console.error("Manual reminder job error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});


module.exports = router;
