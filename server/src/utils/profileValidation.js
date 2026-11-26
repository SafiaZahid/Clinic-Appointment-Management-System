const { HttpError } = require("./helpers");
const { cleanText } = require("./recordValidation");
const { parseAppointmentDate, clinicToday } = require("./dateTime");

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const GENDERS = ["male", "female", "other"];
const PHONE_RE = /^\+?[\d\s-]{7,20}$/;

/** List of short strings: trims, drops blanks and case-insensitive duplicates. */
const cleanList = (arr, field, maxItems, maxLen) => {
  if (!Array.isArray(arr)) throw new HttpError(400, `${field} must be a list.`);
  if (arr.length > maxItems) throw new HttpError(400, `${field} can have at most ${maxItems} items.`);
  const out = [];
  for (const item of arr) {
    if (typeof item !== "string") throw new HttpError(400, `${field} must contain text only.`);
    const t = item.trim();
    if (!t) continue;
    if (t.length > maxLen) throw new HttpError(400, `Each item in ${field} must be at most ${maxLen} characters.`);
    if (!out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  return out;
};

const cleanPhone = (v, field) => {
  const t = cleanText(v, 20, field);
  if (t && !PHONE_RE.test(t)) throw new HttpError(400, `${field} is not a valid phone number.`);
  return t;
};

const isClear = (v) => v === null || v === "";

/**
 * Validates a self-service profile update. Returns only the fields that were sent
 * (a cleared optional field comes back as `undefined`, which removes it from the document).
 * Fields a role is not allowed to have are ignored.
 */
const parseProfileUpdate = (role, body = {}) => {
  const out = {};

  if (body.name !== undefined) {
    const name = cleanText(body.name, 100, "name");
    if (!name) throw new HttpError(400, "name cannot be empty.");
    out.name = name;
  }
  if (body.phone !== undefined) out.phone = cleanPhone(body.phone, "phone") || undefined;
  if (body.profileImage !== undefined) out.profileImage = cleanText(body.profileImage, 500, "profileImage");

  if (role === "patient") {
    if (body.dateOfBirth !== undefined) {
      if (isClear(body.dateOfBirth)) out.dateOfBirth = undefined;
      else {
        if (typeof body.dateOfBirth !== "string") throw new HttpError(400, "dateOfBirth must be YYYY-MM-DD.");
        const d = parseAppointmentDate(body.dateOfBirth);
        if (!d) throw new HttpError(400, "dateOfBirth must be a valid date (YYYY-MM-DD).");
        if (d > clinicToday()) throw new HttpError(400, "dateOfBirth cannot be in the future.");
        if (d.getUTCFullYear() < 1900) throw new HttpError(400, "dateOfBirth is not realistic.");
        out.dateOfBirth = d;
      }
    }
    if (body.gender !== undefined) {
      if (isClear(body.gender)) out.gender = undefined;
      else if (!GENDERS.includes(body.gender)) throw new HttpError(400, `gender must be one of: ${GENDERS.join(", ")}.`);
      else out.gender = body.gender;
    }
    if (body.bloodGroup !== undefined) {
      if (isClear(body.bloodGroup)) out.bloodGroup = undefined;
      else if (!BLOOD_GROUPS.includes(body.bloodGroup)) {
        throw new HttpError(400, `bloodGroup must be one of: ${BLOOD_GROUPS.join(", ")}.`);
      } else out.bloodGroup = body.bloodGroup;
    }
    if (body.allergies !== undefined) out.allergies = cleanList(body.allergies, "allergies", 30, 80);
    if (body.chronicConditions !== undefined) {
      out.chronicConditions = cleanList(body.chronicConditions, "chronicConditions", 30, 80);
    }
    if (body.emergencyContact !== undefined) {
      const ec = body.emergencyContact;
      if (isClear(ec)) out.emergencyContact = undefined;
      else {
        if (typeof ec !== "object" || Array.isArray(ec)) throw new HttpError(400, "emergencyContact must be { name, phone }.");
        const name = cleanText(ec.name, 100, "emergencyContact.name");
        const phone = cleanPhone(ec.phone, "emergencyContact.phone");
        if (!name || !phone) throw new HttpError(400, "emergencyContact needs both a name and a phone number.");
        out.emergencyContact = { name, phone };
      }
    }
  }

  if (role === "doctor") {
    if (body.bio !== undefined) out.bio = cleanText(body.bio, 1000, "bio");
    if (body.qualifications !== undefined) out.qualifications = cleanList(body.qualifications, "qualifications", 15, 100);
    if (body.languages !== undefined) out.languages = cleanList(body.languages, "languages", 10, 40);
    if (body.consultationFee !== undefined) {
      if (isClear(body.consultationFee)) out.consultationFee = undefined;
      else {
        const fee = typeof body.consultationFee === "number" ? body.consultationFee : Number(body.consultationFee);
        if (!Number.isFinite(fee) || fee < 0 || fee > 1000000) {
          throw new HttpError(400, "consultationFee must be a number between 0 and 1,000,000.");
        }
        out.consultationFee = fee;
      }
    }
  }

  return out;
};

module.exports = { parseProfileUpdate, BLOOD_GROUPS, GENDERS };
