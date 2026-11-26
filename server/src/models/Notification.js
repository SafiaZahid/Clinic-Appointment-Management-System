const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: {
      type: String,
      enum: [
        "appointment_requested",
        "appointment_approved",
        "appointment_rejected",
        "appointment_cancelled",
        "appointment_reminder",
        "record_added",
        "followup_reminder",
        "system",
      ],
      default: "system",
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment" },
    record: { type: mongoose.Schema.Types.ObjectId, ref: "MedicalRecord" },
    isRead: { type: Boolean, default: false },
    dedupeKey: { type: String }, // lets reminders be created at most once per user
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index(
  { user: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: "string" } }, name: "unique_user_dedupe" }
);

module.exports = mongoose.model("Notification", notificationSchema);
