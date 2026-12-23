const express = require("express");
const prisma = require("../lib/prisma");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

// GET /availability/:providerId (Public — customers view working hours)
router.get("/:providerId", async (req, res) => {
  try {
    const providerId = Number(req.params.providerId);
    if (!Number.isInteger(providerId) || providerId <= 0) {
      return res.status(400).json({ message: "Invalid providerId" });
    }

    const slots = await prisma.availability.findMany({
      where: { providerId, isActive: true },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });

    res.json(slots);
  } catch (err) {
    console.error("Get availability error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// POST /availability (Protected — PROVIDER or ADMIN only)
router.post("/", authenticate, authorize("PROVIDER", "ADMIN"), async (req, res) => {
  try {
    const { dayOfWeek, startTime, endTime } = req.body || {};

    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      return res.status(400).json({
        message: "dayOfWeek must be an integer from 0 (Sun) to 6 (Sat)",
      });
    }

    if (typeof startTime !== "string" || !TIME_REGEX.test(startTime)) {
      return res.status(400).json({ message: "Invalid startTime format. Use HH:MM" });
    }

    if (typeof endTime !== "string" || !TIME_REGEX.test(endTime)) {
      return res.status(400).json({ message: "Invalid endTime format. Use HH:MM" });
    }

    // Zero-padded 24h strings compare cleanly ("09:00" < "17:00")
    if (startTime >= endTime) {
      return res.status(400).json({ message: "endTime must be after startTime" });
    }

    const providerId = req.user.userId;

    // Check overlap with existing active windows on the same day
    const existingSlots = await prisma.availability.findMany({
      where: { providerId, dayOfWeek, isActive: true },
    });

    const overlaps = existingSlots.some(
      (slot) => startTime < slot.endTime && slot.startTime < endTime
    );
    if (overlaps) {
      return res.status(409).json({
        message: "This availability window overlaps with an existing slot",
      });
    }

    const availability = await prisma.availability.create({
      data: { providerId, dayOfWeek, startTime, endTime },
    });

    res.status(201).json({
      message: "Availability added successfully",
      availability,
    });
  } catch (err) {
    if (err.code === "P2002") {
      return res.status(409).json({ message: "Availability slot already exists" });
    }
    console.error("Create availability error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// DELETE /availability/:id (Protected — owner or ADMIN)
router.delete("/:id", authenticate, authorize("PROVIDER", "ADMIN"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid availability id" });
    }

    const slot = await prisma.availability.findUnique({ where: { id } });
    if (!slot) {
      return res.status(404).json({ message: "Availability slot not found" });
    }

    if (slot.providerId !== req.user.userId && req.user.role !== "ADMIN") {
      return res.status(403).json({ message: "You can only delete your own availability" });
    }

    await prisma.availability.delete({ where: { id } });

    res.json({ message: "Availability removed successfully" });
  } catch (err) {
    console.error("Delete availability error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

module.exports = router;