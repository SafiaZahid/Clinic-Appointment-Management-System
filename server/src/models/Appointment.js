const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    appointmentDate: { type: Date, required: [true, "Appointment date is required"] },
    appointmentTime: {
      type: String,
      required: [true, "Appointment time is required"],
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in HH:MM (24h) format"],
    },
    reason: { type: String, required: [true, "Reason for visit is required"], trim: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "cancelled"],
      default: "pending",
    },
  },
  { timestamps: true }
);

appointmentSchema.index({ patient: 1, createdAt: -1 });
appointmentSchema.index({ doctor: 1, status: 1, appointmentDate: 1 });

// DB-level guard so two concurrent requests can't create duplicate PENDING bookings
// for the same patient/doctor/date/time.
appointmentSchema.index(
  { patient: 1, doctor: 1, appointmentDate: 1, appointmentTime: 1 },
  { unique: true, partialFilterExpression: { status: "pending" }, name: "unique_pending_per_patient_slot" }
);

// DB-level guard against two approved appointments for the same doctor slot (race conditions).
appointmentSchema.index(
  { doctor: 1, appointmentDate: 1, appointmentTime: 1 },
  { unique: true, partialFilterExpression: { status: "approved" }, name: "unique_approved_slot" }
);

module.exports = mongoose.model("Appointment", appointmentSchema);
