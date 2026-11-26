require("dotenv").config();
const User = require("../models/User");
const Appointment = require("../models/Appointment");
const DoctorAvailability = require("../models/DoctorAvailability");
const MedicalRecord = require("../models/MedicalRecord");

/** Creates the default admin only if no admin exists. */
const seedAdmin = async () => {
  const existing = await User.findOne({ role: "admin" });
  if (existing) return existing;

  if (process.env.NODE_ENV === "production" && !process.env.ADMIN_PASSWORD) {
    throw new Error("ADMIN_PASSWORD must be set in production (refusing to use the default password).");
  }

  if (process.env.NODE_ENV === "production" && !process.env.ADMIN_PASSWORD) {
    throw new Error("ADMIN_PASSWORD must be set in production to create the default admin.");
  }
  const email = (process.env.ADMIN_EMAIL || "admin@clinic.com").toLowerCase();
  const admin = await User.create({
    name: process.env.ADMIN_NAME || "Clinic Admin",
    email,
    password: process.env.ADMIN_PASSWORD || "Admin@12345",
    role: "admin",
  });
  console.log(`Default admin created: ${admin.email}`);
  return admin;
};

const SAMPLE_PASSWORD = "Password@123";

const SAMPLE_DOCTORS = [
  { name: "Dr. Ahmed Khan", email: "dr.ahmed@clinic.com", specialization: "Cardiologist", experience: 5, bio: "Heart specialist focused on blood pressure, cholesterol and preventive cardiology.", qualifications: ["MBBS", "FCPS (Cardiology)"], languages: ["Urdu", "English"], consultationFee: 2500 },
  { name: "Dr. Sara Malik", email: "dr.sara@clinic.com", specialization: "Dermatologist", experience: 8, bio: "Treats skin, hair and nail conditions for adults and children.", qualifications: ["MBBS", "FCPS (Dermatology)"], languages: ["Urdu", "English", "Punjabi"], consultationFee: 2000 },
  { name: "Dr. Bilal Hussain", email: "dr.bilal@clinic.com", specialization: "Pediatrician", experience: 12, bio: "Child health, vaccinations and growth monitoring.", qualifications: ["MBBS", "MCPS (Pediatrics)"], languages: ["Urdu", "English"], consultationFee: 1500 },
  { name: "Dr. Ayesha Noor", email: "dr.ayesha@clinic.com", specialization: "Neurologist", experience: 10, bio: "Headache, epilepsy and nerve disorders.", qualifications: ["MBBS", "FCPS (Neurology)"], languages: ["Urdu", "English"], consultationFee: 3000 },
];

const SAMPLE_PATIENTS = [
  { name: "Ali Raza", email: "ali@example.com", gender: "male", bloodGroup: "B+", dateOfBirth: new Date("1990-05-14"), allergies: ["Penicillin"], phone: "0300-1234567", emergencyContact: { name: "Hamza Raza", phone: "0301-7654321" } },
  { name: "Fatima Zahra", email: "fatima@example.com", gender: "female", bloodGroup: "O+", dateOfBirth: new Date("1985-09-02"), chronicConditions: ["Hypertension"] },
  { name: "Usman Tariq", email: "usman@example.com", gender: "male", bloodGroup: "A+", dateOfBirth: new Date("2001-01-20") },
];

const futureDate = (daysAhead) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

/** Idempotent: skips any sample user whose email already exists. */
const seedSampleData = async () => {
  const upsertUser = async (data, role) => {
    let user = await User.findOne({ email: data.email });
    if (!user) user = await User.create({ ...data, role, password: SAMPLE_PASSWORD });
    return user;
  };

  const doctors = [];
  for (const d of SAMPLE_DOCTORS) doctors.push(await upsertUser(d, "doctor"));
  const patients = [];
  for (const p of SAMPLE_PATIENTS) patients.push(await upsertUser(p, "patient"));

  for (const doc of doctors) {
    await DoctorAvailability.updateOne(
      { doctor: doc._id },
      {
        $setOnInsert: {
          doctor: doc._id,
          availableDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
          startTime: "09:00",
          endTime: "17:00",
        },
      },
      { upsert: true }
    );
  }

  if ((await Appointment.countDocuments()) === 0) {
    const samples = [
      { patient: patients[0], doctor: doctors[0], days: 2, time: "10:00", reason: "Chest pain check-up", status: "pending" },
      { patient: patients[1], doctor: doctors[0], days: 3, time: "11:30", reason: "Routine heart screening", status: "approved" },
      { patient: patients[2], doctor: doctors[1], days: 4, time: "14:00", reason: "Skin rash consultation", status: "pending" },
      { patient: patients[0], doctor: doctors[2], days: 5, time: "09:30", reason: "Child vaccination follow-up", status: "rejected" },
      { patient: patients[1], doctor: doctors[3], days: 6, time: "15:00", reason: "Recurring headaches", status: "cancelled" },
    ];
    const created = await Appointment.insertMany(
      samples.map((s) => ({
        patient: s.patient._id,
        doctor: s.doctor._id,
        appointmentDate: futureDate(s.days),
        appointmentTime: s.time,
        reason: s.reason,
        status: s.status,
      }))
    );

    // One sample consultation record on the approved appointment (Fatima with Dr. Ahmed).
    const visit = created[1];
    await MedicalRecord.create({
      patient: visit.patient,
      doctor: visit.doctor,
      appointment: visit._id,
      doctorName: doctors[0].name,
      diagnosis: "Mild hypertension",
      notes: "BP 145/92. Advised less salt, daily walk, and a review in two weeks.",
      medicines: [
        { name: "Amlodipine", dosage: "5 mg", frequency: "Once a day", duration: "30 days", instructions: "Morning, after breakfast" },
      ],
      tests: [{ name: "Lipid profile", instructions: "Fasting 10-12 hours" }, { name: "ECG" }],
      followUpDate: futureDate(17),
    });
  }
  console.log("Sample clinic data ready.");
};

// `npm run seed` - run standalone
if (require.main === module) {
  const connectDB = require("../config/db");
  (async () => {
    await connectDB();
    await seedAdmin();
    await seedSampleData();
    process.exit(0);
  })().catch((err) => {
    console.error("Seeding failed:", err.message);
    process.exit(1);
  });
}

module.exports = { seedAdmin, seedSampleData };
