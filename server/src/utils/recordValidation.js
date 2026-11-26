const { HttpError } = require("./helpers");

/** Optional text field: "" when missing, 400 when not a string or too long. */
const cleanText = (v, max, field) => {
  if (v === undefined || v === null || v === "") return "";
  if (typeof v !== "string") throw new HttpError(400, `${field} must be text.`);
  const t = v.trim();
  if (t.length > max) throw new HttpError(400, `${field} must be at most ${max} characters.`);
  return t;
};

const parseList = (arr, field, maxItems, mapItem) => {
  if (arr === undefined) return undefined; // not provided -> leave unchanged on update
  if (!Array.isArray(arr)) throw new HttpError(400, `${field} must be a list.`);
  if (arr.length > maxItems) throw new HttpError(400, `${field} can have at most ${maxItems} items.`);
  return arr.map((item, i) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new HttpError(400, `${field}[${i}] must be an object.`);
    }
    return mapItem(item, `${field}[${i}]`);
  });
};

const parseMedicines = (arr) =>
  parseList(arr, "medicines", 30, (m, label) => {
    const name = cleanText(m.name, 100, `${label}.name`);
    if (!name) throw new HttpError(400, `${label}.name is required.`);
    return {
      name,
      dosage: cleanText(m.dosage, 100, `${label}.dosage`),
      frequency: cleanText(m.frequency, 100, `${label}.frequency`),
      duration: cleanText(m.duration, 100, `${label}.duration`),
      instructions: cleanText(m.instructions, 300, `${label}.instructions`),
    };
  });

const parseTests = (arr) =>
  parseList(arr, "tests", 30, (t, label) => {
    const name = cleanText(t.name, 100, `${label}.name`);
    if (!name) throw new HttpError(400, `${label}.name is required.`);
    return {
      name,
      instructions: cleanText(t.instructions, 300, `${label}.instructions`),
      result: cleanText(t.result, 1000, `${label}.result`),
    };
  });

/**
 * Simple safety net: flags prescribed medicines whose name contains (or is contained in) one of the
 * patient's recorded allergies. It is a plain text match - brand vs generic names are not resolved -
 * so it supports, and never replaces, the doctor's own judgement. It warns, it does not block.
 */
const allergyWarnings = (patient, medicines) => {
  const allergies = (patient && patient.allergies) || [];
  const out = [];
  for (const med of medicines || []) {
    const m = String(med.name || "").toLowerCase();
    for (const a of allergies) {
      const al = String(a).toLowerCase();
      if (al.length >= 3 && m.length >= 3 && (m.includes(al) || al.includes(m))) {
        out.push(`${med.name} may conflict with the patient's recorded allergy: ${a}.`);
      }
    }
  }
  return out;
};

module.exports = { cleanText, parseMedicines, parseTests, allergyWarnings };
