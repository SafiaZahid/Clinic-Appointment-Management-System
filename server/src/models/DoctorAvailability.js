const mongoose = require("mongoose");

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const doctorAvailabilitySchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    availableDays: {
      type: [{ type: String, enum: DAYS }],
      default: [],
    },
    startTime: { type: String, match: [TIME_RE, "startTime must be HH:MM"], default: "09:00" },
    endTime: { type: String, match: [TIME_RE, "endTime must be HH:MM"], default: "17:00" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("DoctorAvailability", doctorAvailabilitySchema);
module.exports.DAYS = DAYS;
