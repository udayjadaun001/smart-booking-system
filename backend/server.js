require("dotenv").config();

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is missing in .env");
}

const express = require("express");
const authRoutes = require("./src/routes/auth");
const serviceRoutes = require("./src/routes/services");
const availabilityRoutes = require("./src/routes/availability");
const bookingRoutes = require("./src/routes/bookings");
const cors = require("cors");
const adminRoutes = require("./src/routes/admin");
const { startReminderCron } = require("./src/jobs/reminderJob");


const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));

app.use(express.json());

app.get("/", (req, res) => {
  res.send("Smart Booking System API is running!");
});

app.use("/auth", authRoutes);
app.use("/services", serviceRoutes);
app.use("/availability", availabilityRoutes);
app.use("/bookings", bookingRoutes);
app.use("/admin", adminRoutes);

// Handle malformed JSON cleanly (JSON instead of HTML!)
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON body" });
  }
  console.error("Unhandled error:", err);
  res.status(500).json({ message: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  startReminderCron();
});