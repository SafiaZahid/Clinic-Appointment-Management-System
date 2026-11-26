const mongoose = require("mongoose");
const Appointment = require("../models/Appointment");
const MedicalRecord = require("../models/MedicalRecord");
const Notification = require("../models/Notification");
const { asyncHandler, HttpError, str } = require("../utils/helpers");
const { clinicToday, isoDay, slotDateTime } = require("../utils/dateTime");

const DAY = 86400000;

/**
 * Reminders are created lazily when the patient opens their notifications (no background job needed).
 * Each one is created at most once thanks to the unique dedupeKey.
 */
const syncPatientReminders = async (user) => {
  const today = clinicToday();
  const tomorrow = new Date(today.getTime() + DAY);
  const inTwoDays = new Date(today.getTime() + 2 * DAY);
  const now = new Date();

  const add = (data) =>
    Notification.updateOne({ user: user._id, dedupeKey: data.dedupeKey }, { $setOnInsert: { user: user._id, ...data } }, { upsert: true }).catch(
      (err) => {
        if (err.code !== 11000) console.warn("Reminder failed:", err.message);
      }
    );

  const upcoming = await Appointment.find({
    patient: user._id,
    status: "approved",
    appointmentDate: { $gte: today, $lte: tomorrow },
  }).populate("doctor", "name");

  for (const a of upcoming) {
    if (slotDateTime(a.appointmentDate, a.appointmentTime) <= now) continue;
    await add({
      type: "appointment_reminder",
      title: "Appointment reminder",
      message: `You have an appointment with Dr. ${a.doctor ? a.doctor.name : "your doctor"} on ${isoDay(a.appointmentDate)} at ${a.appointmentTime}.`,
      appointment: a._id,
      dedupeKey: `reminder:${a._id}`,
    });
  }

  const followUps = await MedicalRecord.find({ patient: user._id, followUpDate: { $gte: today, $lte: inTwoDays } });
  for (const r of followUps) {
    await add({
      type: "followup_reminder",
      title: "Follow-up visit due",
      message: `Your follow-up with Dr. ${r.doctorName || "your doctor"} is due on ${isoDay(r.followUpDate)}. You can book it from the doctors page.`,
      record: r._id,
      dedupeKey: `followup:${r._id}`,
    });
  }
};

// GET /api/notifications ?unread=true
exports.getMyNotifications = asyncHandler(async (req, res) => {
  if (req.user.role === "patient") await syncPatientReminders(req.user);

  const filter = { user: req.user._id };
  if (str(req.query.unread) === "true") filter.isRead = false;

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
  ]);
  res.json({ success: true, unreadCount, count: notifications.length, notifications });
});

// PATCH /api/notifications/read-all
exports.markAllRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
  res.json({ success: true, message: "All notifications marked as read.", updated: result.modifiedCount || 0 });
});

// PATCH /api/notifications/:id/read
exports.markRead = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid notification id.");
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { isRead: true }, { new: true });
  if (!n) throw new HttpError(404, "Notification not found.");
  res.json({ success: true, notification: n });
});
