const express = require("express");
const prisma = require("../lib/prisma");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();

// GET /services (Public — customers browse services)
// Optional filter: /services?providerId=2
router.get("/", async (req, res) => {
  try {
    const where = { isActive: true };

    if (req.query.providerId !== undefined) {
      const providerId = Number(req.query.providerId);
      if (!Number.isInteger(providerId) || providerId <= 0) {
        return res.status(400).json({ message: "Invalid providerId" });
      }
      where.providerId = providerId;
    }

    const services = await prisma.service.findMany({
      where,
      include: {
        provider: {
          select: { id: true, name: true },
        },
      },
      orderBy: { id: "asc" },
    });

    res.json(services);
  } catch (err) {
    console.error("Get services error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// POST /services (Protected — PROVIDER or ADMIN only)
router.post("/", authenticate, authorize("PROVIDER", "ADMIN"), async (req, res) => {
  try {
    const { name, description, durationMinutes, price } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Service name is required" });
    }

    if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 480) {
      return res.status(400).json({
        message: "durationMinutes must be an integer between 5 and 480",
      });
    }

    if (typeof price !== "number" || !Number.isFinite(price) || price < 0) {
      return res.status(400).json({ message: "price must be a non-negative number" });
    }

    const service = await prisma.service.create({
      data: {
        name: name.trim(),
        description: typeof description === "string" ? description.trim() : null,
        durationMinutes,
        price,
        providerId: req.user.userId,
      },
    });

    res.status(201).json({
      message: "Service created successfully",
      service,
    });
  } catch (err) {
    console.error("Create service error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

// DELETE /services/:id (Soft delete — preserves booking history!)
router.delete("/:id", authenticate, authorize("PROVIDER", "ADMIN"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid service id" });
    }

    const service = await prisma.service.findUnique({ where: { id } });
    if (!service) {
      return res.status(404).json({ message: "Service not found" });
    }

    // Ownership check: Provider can delete only their own service
    if (service.providerId !== req.user.userId && req.user.role !== "ADMIN") {
      return res.status(403).json({ message: "You can only delete your own services" });
    }

    const updated = await prisma.service.update({
      where: { id },
      data: { isActive: false },
    });

    res.json({ message: "Service deactivated successfully", service: updated });
  } catch (err) {
    console.error("Delete service error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

module.exports = router;