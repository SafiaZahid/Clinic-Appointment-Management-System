const mongoose = require("mongoose");
const User = require("../models/User");
const Appointment = require("../models/Appointment");
const DoctorAvailability = require("../models/DoctorAvailability");
const DoctorLeave = require("../models/DoctorLeave");
const MedicalRecord = require("../models/MedicalRecord");
const Notification = require("../models/Notification");
const { asyncHandler, HttpError, escapeRegex, str } = require("../utils/helpers");
const { notifyMany } = require("../utils/notify");
const { isoDay } = require("../utils/dateTime");

const STATUSES = ["pending", "approved", "rejected", "cancelled"];

// GET /api/admin/users ?role=&search=
exports.getUsers = asyncHandler(async (req, res) => {
  const { role } = req.query;
  const search = str(req.query.search);
  const filter = {};
  if (role) {
    if (!["admin", "doctor", "patient"].includes(role)) throw new HttpError(400, "Invalid role filter.");
    filter.role = role;
  }
  if (search && search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const users = await User.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, count: users.length, users });
});

// POST /api/admin/doctors
exports.addDoctor = asyncHandler(async (req, res) => {
  const { name, email, password, specialization, experience, profileImage } = req.body;
  if (
    [name, email, password, specialization].some((v) => typeof v !== "string" || !v.trim()) ||
    experience === undefined ||
    experience === ""
  ) {
    throw new HttpError(400, "name, email, password, specialization and experience are required.");
  }
  if (String(password).length < 6) throw new HttpError(400, "Password must be at least 6 characters.");
  const exp = Number(experience);
  if (Number.isNaN(exp) || exp < 0) throw new HttpError(400, "experience must be a non-negative number (years).");

  const exists = await User.findOne({ email: String(email).toLowerCase().trim() });
  if (exists) throw new HttpError(409, "An account with this email already exists.");

  const doctor = await User.create({
    name,
    email,
    password,
    role: "doctor", // forced regardless of body
    specialization,
    experience: exp,
    profileImage: typeof profileImage === "string" ? profileImage : undefined,
  });
  res.status(201).json({ success: true, message: "Doctor account created.", user: doctor });
});

// DELETE /api/admin/users/:id  (doctors and patients only)
exports.deleteUser = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid user id.");
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, "User not found.");
  if (user.role === "admin") throw new HttpError(403, "Admin accounts cannot be deleted.");

  // Clean up everything that references this user
  if (user.role === "doctor") {
    await Appointment.deleteMany({ doctor: user._id });
    await DoctorAvailability.deleteMany({ doctor: user._id });
    await DoctorLeave.deleteMany({ doctor: user._id });
  } else {
    await Appointment.deleteMany({ patient: user._id });
    await MedicalRecord.deleteMany({ patient: user._id }); // a patient's records go with the patient
  }
  await Notification.deleteMany({ user: user._id });
  await user.deleteOne();

  res.json({ success: true, message: `${user.role === "doctor" ? "Doctor" : "Patient"} account deleted.` });
});

// PATCH /api/admin/users/:id/status  body: { isActive: boolean }
exports.setUserStatus = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid user id.");
  const { isActive } = req.body;
  if (typeof isActive !== "boolean") throw new HttpError(400, "isActive must be true or false.");

  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, "User not found.");
  if (user.role === "admin") throw new HttpError(403, "Admin accounts cannot be activated or deactivated here.");

  user.isActive = isActive;
  await user.save();

  // A deactivated doctor can no longer act on requests, so reject their pending ones
  // instead of leaving patients waiting forever.
  let rejectedPending = 0;
  if (user.role === "doctor" && !isActive) {
    const pending = await Appointment.find({ doctor: user._id, status: "pending" }).select(
      "patient appointmentDate appointmentTime"
    );
    if (pending.length) {
      await Appointment.updateMany({ _id: { $in: pending.map((a) => a._id) } }, { status: "rejected" });
      rejectedPending = pending.length;
      await notifyMany(
        pending.map((a) => ({
          user: a.patient,
          type: "appointment_rejected",
          title: "Appointment rejected",
          message: `Dr. ${user.name} is no longer available, so your appointment on ${isoDay(a.appointmentDate)} at ${a.appointmentTime} was rejected. Please book another doctor.`,
          appointment: a._id,
        }))
      );
    }
  }

  res.json({
    success: true,
    message: `Account ${isActive ? "activated" : "deactivated"}.` +
      (rejectedPending ? ` ${rejectedPending} pending appointment(s) were rejected automatically.` : ""),
    rejectedPending,
    user,
  });
});

// GET /api/admin/appointments ?status=
exports.getAllAppointments = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) {
    if (!STATUSES.includes(req.query.status)) throw new HttpError(400, `status must be one of: ${STATUSES.join(", ")}.`);
    filter.status = req.query.status;
  }
  const appointments = await Appointment.find(filter)
    .populate("patient", "name email profileImage")
    .populate("doctor", "name email specialization experience profileImage")
    .sort({ appointmentDate: -1, appointmentTime: -1 });

  res.json({ success: true, count: appointments.length, appointments });
});

// GET /api/admin/stats
exports.getStats = asyncHandler(async (_req, res) => {
  const [totalPatients, totalDoctors, totalAppointments, rows] = await Promise.all([
    User.countDocuments({ role: "patient" }),
    User.countDocuments({ role: "doctor" }),
    Appointment.countDocuments(),
    Appointment.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);
  const appointmentsByStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  rows.forEach((r) => (appointmentsByStatus[r._id] = r.count));

  res.json({
    success: true,
    stats: { totalPatients, totalDoctors, totalAppointments, appointmentsByStatus },
  });
});
