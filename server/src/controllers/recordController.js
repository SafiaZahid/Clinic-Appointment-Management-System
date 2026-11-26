const mongoose = require("mongoose");
const Appointment = require("../models/Appointment");
const MedicalRecord = require("../models/MedicalRecord");
const User = require("../models/User");
const { asyncHandler, HttpError } = require("../utils/helpers");
const { parseAppointmentDate, isoDay } = require("../utils/dateTime");
const { notify } = require("../utils/notify");
const { renderPrescriptionHtml } = require("../utils/prescriptionHtml");
const { cleanText, parseMedicines, parseTests, allergyWarnings } = require("../utils/recordValidation");

const checkId = (id, label = "id") => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, `Invalid ${label}.`);
};

const populateRecord = (query) =>
  query
    .populate("doctor", "name specialization profileImage")
    .populate("patient", "name email profileImage phone dateOfBirth gender bloodGroup allergies chronicConditions")
    .populate("appointment", "appointmentDate appointmentTime reason status");

const parseFollowUp = (v) => {
  if (v === undefined) return undefined;
  if (v === null || v === "") return null;
  if (typeof v !== "string") throw new HttpError(400, "followUpDate must be a date (YYYY-MM-DD).");
  const d = parseAppointmentDate(v);
  if (!d) throw new HttpError(400, "followUpDate must be a valid date (YYYY-MM-DD).");
  return d;
};

const isEmptyRecord = (r) => !r.diagnosis && !r.notes && !r.medicines.length && !r.tests.length;

// POST /api/records  (doctor)
// body: { appointment, diagnosis?, notes?, medicines?: [{name,dosage,frequency,duration,instructions}],
//         tests?: [{name,instructions,result}], followUpDate? }
exports.createRecord = asyncHandler(async (req, res) => {
  const { appointment: appointmentId } = req.body;
  if (typeof appointmentId !== "string") throw new HttpError(400, "appointment (id) is required.");
  checkId(appointmentId, "appointment id");

  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) throw new HttpError(404, "Appointment not found.");
  if (String(appointment.doctor) !== String(req.user._id)) {
    throw new HttpError(403, "You can only write records for your own appointments.");
  }
  if (appointment.status !== "approved") {
    throw new HttpError(409, `A record can only be added to an approved appointment (this one is ${appointment.status}).`);
  }
  if (await MedicalRecord.exists({ appointment: appointment._id })) {
    throw new HttpError(409, "A record already exists for this appointment. Update it instead (PATCH /api/records/:id).");
  }

  const data = {
    diagnosis: cleanText(req.body.diagnosis, 500, "diagnosis"),
    notes: cleanText(req.body.notes, 3000, "notes"),
    medicines: parseMedicines(req.body.medicines) || [],
    tests: parseTests(req.body.tests) || [],
  };
  if (isEmptyRecord(data)) {
    throw new HttpError(400, "Add at least a diagnosis, notes, a medicine or a test.");
  }
  const followUpDate = parseFollowUp(req.body.followUpDate);

  const patientDoc = await User.findById(appointment.patient);

  const record = await MedicalRecord.create({
    ...data,
    followUpDate: followUpDate || null,
    patient: appointment.patient,
    doctor: req.user._id,
    doctorName: req.user.name,
    appointment: appointment._id,
  });
  const populated = await populateRecord(MedicalRecord.findById(record._id));

  await notify(appointment.patient, {
    type: "record_added",
    title: "Your visit record is ready",
    message: `Dr. ${req.user.name} added your diagnosis and prescription from ${isoDay(appointment.appointmentDate)}.`,
    record: record._id,
    appointment: appointment._id,
  });

  res.status(201).json({
    success: true,
    message: "Medical record saved.",
    allergyWarnings: allergyWarnings(patientDoc, data.medicines),
    record: populated,
  });
});

// PATCH /api/records/:id  (doctor who wrote it) - only the fields you send are changed
exports.updateRecord = asyncHandler(async (req, res) => {
  checkId(req.params.id, "record id");
  const record = await MedicalRecord.findById(req.params.id);
  if (!record) throw new HttpError(404, "Record not found.");
  if (String(record.doctor) !== String(req.user._id)) {
    throw new HttpError(403, "You can only edit records you wrote.");
  }

  if (req.body.diagnosis !== undefined) record.diagnosis = cleanText(req.body.diagnosis, 500, "diagnosis");
  if (req.body.notes !== undefined) record.notes = cleanText(req.body.notes, 3000, "notes");
  const medicines = parseMedicines(req.body.medicines);
  if (medicines !== undefined) record.medicines = medicines;
  const tests = parseTests(req.body.tests);
  if (tests !== undefined) record.tests = tests;
  const followUp = parseFollowUp(req.body.followUpDate);
  if (followUp !== undefined) record.followUpDate = followUp;

  if (isEmptyRecord(record)) throw new HttpError(400, "A record cannot be left completely empty.");
  await record.save();

  const populated = await populateRecord(MedicalRecord.findById(record._id));
  const patientDoc = await User.findById(record.patient);
  res.json({
    success: true,
    message: "Medical record updated.",
    allergyWarnings: allergyWarnings(patientDoc, record.medicines),
    record: populated,
  });
});

// GET /api/records/my  (patient) - own history, newest first
exports.getMyRecords = asyncHandler(async (req, res) => {
  const records = await populateRecord(MedicalRecord.find({ patient: req.user._id }).sort({ createdAt: -1 }));
  res.json({ success: true, count: records.length, records });
});

// GET /api/records/patient/:patientId  (doctor)
// Allowed only for patients who have (or had) an approved appointment with this doctor.
exports.getPatientRecords = asyncHandler(async (req, res) => {
  checkId(req.params.patientId, "patient id");
  const patient = await User.findOne({ _id: req.params.patientId, role: "patient" });
  if (!patient) throw new HttpError(404, "Patient not found.");

  const related = await Appointment.exists({ doctor: req.user._id, patient: patient._id, status: "approved" });
  if (!related) throw new HttpError(403, "You can only view records of patients who have an approved appointment with you.");

  const records = await populateRecord(MedicalRecord.find({ patient: patient._id }).sort({ createdAt: -1 }));
  res.json({ success: true, patient, count: records.length, records });
});

// Loads a record for the logged-in user: only the patient it belongs to or the doctor who wrote it.
const loadRecordForUser = async (req) => {
  checkId(req.params.id, "record id");
  const record = await populateRecord(MedicalRecord.findById(req.params.id));
  if (!record) throw new HttpError(404, "Record not found.");

  const uid = String(req.user._id);
  const patientId = String(record.patient._id || record.patient);
  const doctorId = record.doctor ? String(record.doctor._id || record.doctor) : null;
  if (uid !== patientId && uid !== doctorId) throw new HttpError(403, "You do not have access to this record.");
  return record;
};

// GET /api/records/:id  (the patient it belongs to, or the doctor who wrote it)
exports.getRecord = asyncHandler(async (req, res) => {
  const record = await loadRecordForUser(req);
  res.json({ success: true, record });
});

// GET /api/records/:id/prescription  -> printable HTML page (Print / Save as PDF).
// The frontend fetches it with the auth header and shows it in an iframe or a new window.
exports.getPrescription = asyncHandler(async (req, res) => {
  const record = await loadRecordForUser(req);
  res.set("Content-Type", "text/html; charset=utf-8");
  res.set("X-Content-Type-Options", "nosniff");
  res.send(renderPrescriptionHtml(record.toJSON()));
});
