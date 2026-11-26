const mongoose = require("mongoose");

const medicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    dosage: { type: String, trim: true, maxlength: 100, default: "" }, // e.g. "500 mg"
    frequency: { type: String, trim: true, maxlength: 100, default: "" }, // e.g. "2 times a day"
    duration: { type: String, trim: true, maxlength: 100, default: "" }, // e.g. "5 days"
    instructions: { type: String, trim: true, maxlength: 300, default: "" }, // e.g. "after meals"
  },
  { _id: true }
);

const testSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 }, // e.g. "CBC", "Lipid profile"
    instructions: { type: String, trim: true, maxlength: 300, default: "" }, // e.g. "fasting 8 hours"
    result: { type: String, trim: true, maxlength: 1000, default: "" }, // doctor can fill in later
  },
  { _id: true }
);

// One medical record (consultation notes + prescription) per appointment.
const medicalRecordSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true, unique: true },
    doctorName: { type: String, trim: true }, // snapshot, so history still reads well if the doctor is deleted
    diagnosis: { type: String, trim: true, maxlength: 500, default: "" },
    notes: { type: String, trim: true, maxlength: 3000, default: "" },
    medicines: { type: [medicineSchema], default: [] },
    tests: { type: [testSchema], default: [] },
    followUpDate: { type: Date, default: null },
  },
  { timestamps: true }
);

medicalRecordSchema.index({ patient: 1, createdAt: -1 });

module.exports = mongoose.model("MedicalRecord", medicalRecordSchema);
