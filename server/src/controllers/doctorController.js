const mongoose = require("mongoose");
const User = require("../models/User");
const DoctorAvailability = require("../models/DoctorAvailability");
const Appointment = require("../models/Appointment");
const DoctorLeave = require("../models/DoctorLeave");
const { asyncHandler, HttpError, escapeRegex, str } = require("../utils/helpers");
const { notifyMany } = require("../utils/notify");
const {
  TIME_RE,
  DAY_NAMES,
  parseAppointmentDate,
  slotDateTime,
  dayName,
  getClinicHours,
  getSlotMinutes,
  generateSlots,
  clinicToday,
  isoDay,
} = require("../utils/dateTime");

// GET /api/doctors?search=&specialization=
exports.listDoctors = asyncHandler(async (req, res) => {
  const search = str(req.query.search);
  const specialization = str(req.query.specialization);
  const filter = { role: "doctor", isActive: true };

  if (specialization) {
    filter.specialization = new RegExp(`^${escapeRegex(specialization.trim())}$`, "i");
  }
  if (search) {
    const rx = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ name: rx }, { specialization: rx }];
  }

  // Public (logged-out) view never exposes contact details.
  const doctors = await User.find(filter).select(req.publicView ? "-phone -email" : "-phone").sort({ name: 1 });
  res.json({ success: true, count: doctors.length, doctors });
});

// Earliest bookable slot in the next `days` days (respects leave, working days/hours, taken and past slots).
const findNextSlot = async (doctor, availability, days = 14) => {
  const DAY = 86400000;
  const start = clinicToday();
  const end = new Date(start.getTime() + (days - 1) * DAY);
  const [leaves, approved] = await Promise.all([
    DoctorLeave.find({ doctor: doctor._id, toDate: { $gte: start }, fromDate: { $lte: end } }),
    Appointment.find({ doctor: doctor._id, status: "approved", appointmentDate: { $gte: start, $lte: end } }).select(
      "appointmentDate appointmentTime"
    ),
  ]);
  const hasOwn = availability && availability.availableDays.length > 0;
  const hours = hasOwn ? availability : getClinicHours();
  const times = generateSlots(hours.startTime, hours.endTime, getSlotMinutes());
  const now = new Date();

  for (let i = 0; i < days; i++) {
    const date = new Date(start.getTime() + i * DAY);
    if (hasOwn && !availability.availableDays.includes(dayName(date))) continue;
    if (leaves.some((l) => l.fromDate <= date && l.toDate >= date)) continue;
    const taken = new Set(
      approved.filter((a) => a.appointmentDate.getTime() === date.getTime()).map((a) => a.appointmentTime)
    );
    const time = times.find((t) => !taken.has(t) && slotDateTime(date, t) > now);
    if (time) return { date: isoDay(date), time };
  }
  return null;
};

// GET /api/doctors/:id
exports.getDoctor = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid doctor id.");
  const doctor = await User.findOne({ _id: req.params.id, role: "doctor", isActive: true }).select(
    req.publicView ? "-phone -email" : "-phone"
  );
  if (!doctor) throw new HttpError(404, "Doctor not found.");

  const availability = await DoctorAvailability.findOne({ doctor: doctor._id });
  const upcomingLeaves = await DoctorLeave.find({ doctor: doctor._id, toDate: { $gte: clinicToday() } }).sort({
    fromDate: 1,
  });
  const nextAvailable = await findNextSlot(doctor, availability);
  res.json({ success: true, doctor, availability, upcomingLeaves, nextAvailable });
});

// PUT /api/doctors/me/availability  (doctor, bonus)
exports.setMyAvailability = asyncHandler(async (req, res) => {
  const { availableDays, startTime, endTime } = req.body;

  if (!Array.isArray(availableDays) || availableDays.some((d) => !DAY_NAMES.includes(d))) {
    throw new HttpError(400, `availableDays must be an array of: ${DAY_NAMES.join(", ")}.`);
  }
  if (!TIME_RE.test(startTime || "") || !TIME_RE.test(endTime || "")) {
    throw new HttpError(400, "startTime and endTime must be in HH:MM (24h) format.");
  }
  if (startTime >= endTime) throw new HttpError(400, "startTime must be earlier than endTime.");

  const availability = await DoctorAvailability.findOneAndUpdate(
    { doctor: req.user._id },
    { doctor: req.user._id, availableDays, startTime, endTime },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json({ success: true, message: "Availability saved.", availability });
});

// GET /api/doctors/me/availability  (doctor, bonus)
exports.getMyAvailability = asyncHandler(async (req, res) => {
  const availability = await DoctorAvailability.findOne({ doctor: req.user._id });
  res.json({ success: true, availability });
});

// GET /api/doctors/:id/slots?date=YYYY-MM-DD
// Only returns slots a patient can actually book right now: inside working hours, on a day the
// doctor works, not already approved for someone else, and NOT in the past (so at 2 PM today the
// 9 AM slot is no longer offered).
exports.getAvailableSlots = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid doctor id.");
  const date = parseAppointmentDate(str(req.query.date));
  if (!date) throw new HttpError(400, "date query param is required (YYYY-MM-DD).");

  const doctor = await User.findOne({ _id: req.params.id, role: "doctor", isActive: true });
  if (!doctor) throw new HttpError(404, "Doctor not found or currently unavailable.");

  const leave = await DoctorLeave.findOne({ doctor: doctor._id, fromDate: { $lte: date }, toDate: { $gte: date } });
  if (leave) {
    return res.json({
      success: true,
      date: req.query.date,
      slots: [],
      onLeave: true,
      message: `Dr. ${doctor.name} is on leave from ${isoDay(leave.fromDate)} to ${isoDay(leave.toDate)}.`,
    });
  }

  const availability = await DoctorAvailability.findOne({ doctor: doctor._id });
  const hasOwnSchedule = availability && availability.availableDays.length > 0;

  if (hasOwnSchedule && !availability.availableDays.includes(dayName(date))) {
    return res.json({
      success: true,
      date: req.query.date,
      slots: [],
      message: `Dr. ${doctor.name} is not available on ${dayName(date)}s.`,
    });
  }

  const hours = hasOwnSchedule ? availability : getClinicHours();
  const slotMinutes = getSlotMinutes();
  const taken = await Appointment.find({ doctor: doctor._id, appointmentDate: date, status: "approved" }).distinct(
    "appointmentTime"
  );

  const now = new Date();
  const slots = generateSlots(hours.startTime, hours.endTime, slotMinutes).filter(
    (t) => !taken.includes(t) && slotDateTime(date, t) > now
  );

  res.json({
    success: true,
    date: req.query.date,
    slotMinutes,
    count: slots.length,
    slots,
    ...(slots.length === 0 ? { message: "No slots left for this day. Please choose another date." } : {}),
  });
});

// POST /api/doctors/me/leaves  (doctor)  body: { fromDate, toDate, reason? }
// The account stays active; bookings are blocked only on these days.
exports.addMyLeave = asyncHandler(async (req, res) => {
  const { fromDate, toDate, reason } = req.body;
  if ([fromDate, toDate].some((v) => typeof v !== "string" || !v.trim())) {
    throw new HttpError(400, "fromDate and toDate are required (YYYY-MM-DD).");
  }
  if (reason !== undefined && typeof reason !== "string") throw new HttpError(400, "reason must be text.");

  const from = parseAppointmentDate(fromDate);
  const to = parseAppointmentDate(toDate);
  if (!from || !to) throw new HttpError(400, "fromDate and toDate must be valid dates (YYYY-MM-DD).");
  if (to < from) throw new HttpError(400, "toDate cannot be earlier than fromDate.");
  if (from < clinicToday()) throw new HttpError(400, "Leave cannot start in the past.");

  const overlap = await DoctorLeave.findOne({ doctor: req.user._id, fromDate: { $lte: to }, toDate: { $gte: from } });
  if (overlap) {
    throw new HttpError(
      409,
      `You already have leave from ${isoDay(overlap.fromDate)} to ${isoDay(overlap.toDate)} that overlaps these dates.`
    );
  }

  const leave = await DoctorLeave.create({ doctor: req.user._id, fromDate: from, toDate: to, reason: reason || "" });

  // Pending requests that fall inside the leave can never be served, so reject them.
  const pendingInRange = await Appointment.find({
    doctor: req.user._id,
    status: "pending",
    appointmentDate: { $gte: from, $lte: to },
  }).select("patient appointmentDate appointmentTime");
  const rejected = { modifiedCount: 0 };
  if (pendingInRange.length) {
    await Appointment.updateMany({ _id: { $in: pendingInRange.map((a) => a._id) } }, { status: "rejected" });
    rejected.modifiedCount = pendingInRange.length;
    await notifyMany(
      pendingInRange.map((a) => ({
        user: a.patient,
        type: "appointment_rejected",
        title: "Appointment rejected",
        message: `Dr. ${req.user.name} is on leave, so your appointment on ${isoDay(a.appointmentDate)} at ${a.appointmentTime} was rejected. Please book another date.`,
        appointment: a._id,
      }))
    );
  }
  // Already-approved ones are kept (a doctor cannot cancel approved visits) but we warn about them.
  const approvedInRange = await Appointment.countDocuments({
    doctor: req.user._id,
    status: "approved",
    appointmentDate: { $gte: from, $lte: to },
  });

  res.status(201).json({
    success: true,
    message:
      `Leave saved from ${isoDay(from)} to ${isoDay(to)}.` +
      (rejected.modifiedCount ? ` ${rejected.modifiedCount} pending request(s) in that period were rejected.` : "") +
      (approvedInRange ? ` Warning: you still have ${approvedInRange} approved appointment(s) in that period.` : ""),
    leave,
    rejectedPending: rejected.modifiedCount || 0,
    approvedInRange,
  });
});

// GET /api/doctors/me/leaves  (doctor) - current and upcoming leaves
exports.getMyLeaves = asyncHandler(async (req, res) => {
  const leaves = await DoctorLeave.find({ doctor: req.user._id, toDate: { $gte: clinicToday() } }).sort({
    fromDate: 1,
  });
  res.json({ success: true, count: leaves.length, leaves });
});

// DELETE /api/doctors/me/leaves/:leaveId  (doctor) - cancel a leave / come back early
exports.deleteMyLeave = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.leaveId)) throw new HttpError(400, "Invalid leave id.");
  const leave = await DoctorLeave.findOneAndDelete({ _id: req.params.leaveId, doctor: req.user._id });
  if (!leave) throw new HttpError(404, "Leave not found.");
  res.json({ success: true, message: "Leave removed. Patients can book those days again." });
});
