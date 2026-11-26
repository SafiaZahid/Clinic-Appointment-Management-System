const mongoose = require("mongoose");
const User = require("../models/User");
const Appointment = require("../models/Appointment");
const DoctorAvailability = require("../models/DoctorAvailability");
const DoctorLeave = require("../models/DoctorLeave");
const { asyncHandler, HttpError, escapeRegex, str } = require("../utils/helpers");
const { notify } = require("../utils/notify");
const {
  TIME_RE,
  parseAppointmentDate,
  slotDateTime,
  dayName,
  getClinicHours,
  getSlotMinutes,
  isoDay,
} = require("../utils/dateTime");

const STATUSES = ["pending", "approved", "rejected", "cancelled"];

const checkId = (id, label = "id") => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, `Invalid ${label}.`);
};

// POST /api/appointments  (patient)
exports.bookAppointment = asyncHandler(async (req, res) => {
  const { doctor, appointmentDate, appointmentTime, reason } = req.body;

  if ([doctor, appointmentDate, appointmentTime, reason].some((v) => typeof v !== "string" || !v.trim())) {
    throw new HttpError(400, "doctor, appointmentDate, appointmentTime and reason are all required.");
  }
  checkId(doctor, "doctor id");
  if (!TIME_RE.test(appointmentTime)) {
    throw new HttpError(400, "appointmentTime must be in HH:MM (24h) format, e.g. 14:30.");
  }
  const slotMinutes = getSlotMinutes();
  if (Number(appointmentTime.slice(3)) % slotMinutes !== 0) {
    throw new HttpError(400, `Appointments start on ${slotMinutes}-minute marks (e.g. 10:00, 10:${String(slotMinutes).padStart(2, "0")}).`);
  }
  const date = parseAppointmentDate(appointmentDate);
  if (!date) throw new HttpError(400, "appointmentDate is not a valid date (use YYYY-MM-DD).");

  // No bookings in the past
  if (slotDateTime(date, appointmentTime) <= new Date()) {
    throw new HttpError(400, "You cannot book an appointment in the past.");
  }

  const doc = await User.findOne({ _id: doctor, role: "doctor", isActive: true });
  if (!doc) throw new HttpError(404, "Doctor not found or not currently available.");

  // Doctor on leave (chutti) on that date? Account stays active, but that day cannot be booked.
  const leave = await DoctorLeave.findOne({ doctor: doc._id, fromDate: { $lte: date }, toDate: { $gte: date } });
  if (leave) {
    throw new HttpError(
      409,
      `Dr. ${doc.name} is on leave from ${isoDay(leave.fromDate)} to ${isoDay(leave.toDate)}. Please choose another date.`
    );
  }

  // Doctors are not available 24/7. Use the doctor's own availability if they set one,
  // otherwise fall back to the clinic's default opening hours.
  const availability = await DoctorAvailability.findOne({ doctor: doc._id });
  const hasOwnSchedule = availability && availability.availableDays.length > 0;
  const hours = hasOwnSchedule ? availability : getClinicHours();

  if (hasOwnSchedule && !availability.availableDays.includes(dayName(date))) {
    throw new HttpError(
      400,
      `Dr. ${doc.name} is not available on ${dayName(date)}s. Available days: ${availability.availableDays.join(", ")}.`
    );
  }
  if (appointmentTime < hours.startTime || appointmentTime >= hours.endTime) {
    throw new HttpError(
      400,
      `${hasOwnSchedule ? `Dr. ${doc.name} is` : "Appointments are"} only available between ${hours.startTime} and ${hours.endTime}. For emergencies, please contact the clinic directly.`
    );
  }

  // Same patient cannot hold two live appointments with same doctor/date/time
  const duplicate = await Appointment.findOne({
    patient: req.user._id,
    doctor: doc._id,
    appointmentDate: date,
    appointmentTime,
    status: { $in: ["pending", "approved"] },
  });
  if (duplicate) {
    throw new HttpError(409, "You already have an appointment with this doctor at that date and time.");
  }

  // Slot already approved for someone else
  const taken = await Appointment.findOne({
    doctor: doc._id,
    appointmentDate: date,
    appointmentTime,
    status: "approved",
  });
  if (taken) {
    throw new HttpError(409, "This time slot is already booked for the selected doctor. Please choose another time.");
  }

  const appointment = await Appointment.create({
    patient: req.user._id,
    doctor: doc._id,
    appointmentDate: date,
    appointmentTime,
    reason: String(reason).trim(),
  });
  await appointment.populate("doctor", "name email specialization experience profileImage");

  await notify(doc._id, {
    type: "appointment_requested",
    title: "New appointment request",
    message: `${req.user.name} requested ${isoDay(date)} at ${appointmentTime}: ${String(reason).trim().slice(0, 80)}`,
    appointment: appointment._id,
  });

  res.status(201).json({ success: true, message: "Appointment request sent to the doctor.", appointment });
});

// GET /api/appointments/my  (patient) ?status=
exports.getMyAppointments = asyncHandler(async (req, res) => {
  const filter = { patient: req.user._id };
  if (req.query.status) {
    if (!STATUSES.includes(req.query.status)) throw new HttpError(400, `status must be one of: ${STATUSES.join(", ")}.`);
    filter.status = req.query.status;
  }
  const appointments = await Appointment.find(filter)
    .populate("doctor", "name email specialization experience profileImage isActive")
    .sort({ appointmentDate: -1, appointmentTime: -1 });

  res.json({ success: true, count: appointments.length, appointments });
});

// PATCH /api/appointments/:id/cancel  (patient)
exports.cancelAppointment = asyncHandler(async (req, res) => {
  checkId(req.params.id, "appointment id");
  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) throw new HttpError(404, "Appointment not found.");

  if (String(appointment.patient) !== String(req.user._id)) {
    throw new HttpError(403, "You can only cancel your own appointments.");
  }
  if (appointment.status !== "pending") {
    throw new HttpError(409, `Only pending appointments can be cancelled. This one is already ${appointment.status}.`);
  }

  // Atomic: only flips if it is STILL pending, so a doctor approving at the same moment can't be overwritten.
  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, patient: req.user._id, status: "pending" },
    { status: "cancelled" },
    { new: true }
  ).populate("doctor", "name email specialization experience profileImage");
  if (!updated) {
    throw new HttpError(409, "This appointment was just updated by the doctor and can no longer be cancelled.");
  }

  await notify(updated.doctor._id, {
    type: "appointment_cancelled",
    title: "Appointment cancelled",
    message: `${req.user.name} cancelled their request for ${isoDay(updated.appointmentDate)} at ${updated.appointmentTime}.`,
    appointment: updated._id,
  });

  res.json({ success: true, message: "Appointment cancelled.", appointment: updated });
});

// GET /api/appointments/doctor  (doctor) ?search=<patient name>&status=
exports.getDoctorAppointments = asyncHandler(async (req, res) => {
  const search = str(req.query.search);
  const { status } = req.query;
  const filter = { doctor: req.user._id };

  if (status) {
    if (!STATUSES.includes(status)) throw new HttpError(400, `status must be one of: ${STATUSES.join(", ")}.`);
    filter.status = status;
  }
  if (search && search.trim()) {
    const patients = await User.find({
      role: "patient",
      name: new RegExp(escapeRegex(search.trim()), "i"),
    }).select("_id");
    filter.patient = { $in: patients.map((p) => p._id) };
  }

  const appointments = await Appointment.find(filter)
    .populate("patient", "name email profileImage phone dateOfBirth gender bloodGroup allergies chronicConditions")
    .sort({ appointmentDate: 1, appointmentTime: 1 });

  res.json({ success: true, count: appointments.length, appointments });
});

// GET /api/appointments/doctor/stats  (doctor) - totals for dashboard cards
exports.getDoctorStats = asyncHandler(async (req, res) => {
  const rows = await Appointment.aggregate([
    { $match: { doctor: req.user._id } },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  rows.forEach((r) => (byStatus[r._id] = r.count));
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);

  res.json({ success: true, stats: { totalAppointments: total, byStatus } });
});

// PATCH /api/appointments/:id/status  (doctor) body: { status: "approved" | "rejected" }
exports.updateAppointmentStatus = asyncHandler(async (req, res) => {
  checkId(req.params.id, "appointment id");
  const { status } = req.body;
  if (!["approved", "rejected"].includes(status)) {
    throw new HttpError(400, 'status must be either "approved" or "rejected".');
  }

  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) throw new HttpError(404, "Appointment not found.");

  if (String(appointment.doctor) !== String(req.user._id)) {
    throw new HttpError(403, "You can only approve or reject appointments assigned to you.");
  }
  if (appointment.status !== "pending") {
    throw new HttpError(409, `Only pending appointments can be updated. This one is already ${appointment.status}.`);
  }

  if (status === "approved") {
    if (slotDateTime(appointment.appointmentDate, appointment.appointmentTime) <= new Date()) {
      throw new HttpError(409, "This appointment time has already passed, so it can no longer be approved. You can reject it instead.");
    }
    const clash = await Appointment.findOne({
      _id: { $ne: appointment._id },
      doctor: appointment.doctor,
      appointmentDate: appointment.appointmentDate,
      appointmentTime: appointment.appointmentTime,
      status: "approved",
    });
    if (clash) {
      throw new HttpError(409, "You already have an approved appointment at this date and time.");
    }
  }

  // Atomic: only flips if it is STILL pending, so a patient cancelling at the same moment can't be overwritten.
  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, doctor: req.user._id, status: "pending" },
    { status },
    { new: true }
  ).populate("patient", "name email profileImage");
  if (!updated) {
    throw new HttpError(409, "This appointment was just changed (for example cancelled by the patient). Refresh and try again.");
  }

  await notify(updated.patient._id, {
    type: status === "approved" ? "appointment_approved" : "appointment_rejected",
    title: status === "approved" ? "Appointment approved" : "Appointment rejected",
    message: `Dr. ${req.user.name} ${status} your appointment on ${isoDay(updated.appointmentDate)} at ${updated.appointmentTime}.`,
    appointment: updated._id,
  });

  res.json({ success: true, message: `Appointment ${status}.`, appointment: updated });
});
