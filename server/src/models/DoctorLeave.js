const mongoose = require("mongoose");

// A doctor's leave (chutti): the account stays active, but no bookings are possible
// on any calendar day from fromDate to toDate (inclusive).
const doctorLeaveSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    fromDate: { type: Date, required: [true, "fromDate is required"] }, // midnight UTC of the calendar day
    toDate: { type: Date, required: [true, "toDate is required"] },
    reason: { type: String, trim: true, maxlength: [200, "Reason is too long"], default: "" },
  },
  { timestamps: true }
);

doctorLeaveSchema.index({ doctor: 1, fromDate: 1, toDate: 1 });

module.exports = mongoose.model("DoctorLeave", doctorLeaveSchema);
