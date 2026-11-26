require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const { seedAdmin, seedSampleData } = require("./utils/seed");

const app = express();

app.use(
  cors({
    origin: (process.env.CLIENT_URL || "http://localhost:5173").split(",").map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (_req, res) => res.json({ success: true, message: "Clinic API is running" }));

app.use("/api/public", require("./routes/publicRoutes"));
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/doctors", require("./routes/doctorRoutes"));
app.use("/api/appointments", require("./routes/appointmentRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/api/records", require("./routes/recordRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const start = async () => {
  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is not set. Copy .env.example to .env and fill it in.");
    process.exit(1);
  }
  const weakSecret = process.env.JWT_SECRET === "change_this_to_a_long_random_string" || process.env.JWT_SECRET.length < 32;
  if (weakSecret) {
    if (process.env.NODE_ENV === "production") {
      console.error("JWT_SECRET is the placeholder or shorter than 32 characters. Set a strong secret before running in production.");
      process.exit(1);
    }
    console.warn("WARNING: JWT_SECRET is weak/placeholder. Fine for local dev, never for deployment.");
  }
  if (process.env.NODE_ENV === "production" && process.env.JWT_SECRET.length < 32) {
    console.error("JWT_SECRET must be at least 32 characters in production.");
    process.exit(1);
  }
  await connectDB();
  await seedAdmin();
  if (String(process.env.SEED_SAMPLE_DATA).toLowerCase() === "true") await seedSampleData();
  app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
};

start().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});

module.exports = app;
