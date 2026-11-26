const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Clinic timezone (IANA name). Falls back to the server's own zone if unset/invalid. */
const getClinicTimezone = () => {
  const candidate = process.env.CLINIC_TIMEZONE;
  if (candidate) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: candidate });
      return candidate;
    } catch (_) {
      console.warn(`Invalid CLINIC_TIMEZONE "${candidate}", falling back to server timezone.`);
    }
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
};

/** Default clinic hours, used for doctors who have not set their own availability. */
const getClinicHours = () => ({
  startTime: TIME_RE.test(process.env.CLINIC_OPEN_TIME || "") ? process.env.CLINIC_OPEN_TIME : "09:00",
  endTime: TIME_RE.test(process.env.CLINIC_CLOSE_TIME || "") ? process.env.CLINIC_CLOSE_TIME : "17:00",
});

/** Length of one appointment slot in minutes. Must divide 60 evenly; defaults to 30. */
const getSlotMinutes = () => {
  const n = Number(process.env.SLOT_MINUTES);
  return Number.isInteger(n) && n > 0 && 60 % n === 0 ? n : 30;
};

/**
 * Normalises any date input to midnight UTC of the calendar date given.
 * "2026-12-01" and "2026-12-01T10:00:00Z" both become 2026-12-01T00:00:00.000Z.
 * Returns null for invalid input.
 */
const parseAppointmentDate = (input) => {
  if (!input) return null;
  const str = String(input);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  let d;
  if (m) {
    d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  } else {
    const raw = new Date(str);
    if (isNaN(raw.getTime())) return null;
    d = new Date(Date.UTC(raw.getUTCFullYear(), raw.getUTCMonth(), raw.getUTCDate()));
  }
  return isNaN(d.getTime()) ? null : d;
};

// Offset (ms) of `tz` from UTC at the given instant.
const tzOffsetMs = (date, tz) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const asUTC = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUTC - Math.floor(date.getTime() / 1000) * 1000;
};

/**
 * Converts a normalised appointment date + "HH:MM" (wall-clock time in the CLINIC timezone)
 * into the real instant it refers to, so comparisons with `new Date()` are correct
 * no matter what timezone the server runs in.
 */
const slotDateTime = (dateObj, time) => {
  const tz = getClinicTimezone();
  const [hh, mm] = time.split(":").map(Number);
  const wallAsUTC = Date.UTC(dateObj.getUTCFullYear(), dateObj.getUTCMonth(), dateObj.getUTCDate(), hh, mm);
  let instant = wallAsUTC - tzOffsetMs(new Date(wallAsUTC), tz);
  const corrected = wallAsUTC - tzOffsetMs(new Date(instant), tz); // handles DST edges
  if (corrected !== instant) instant = corrected;
  return new Date(instant);
};

const dayName = (dateObj) => DAY_NAMES[dateObj.getUTCDay()];

const toMinutes = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const fromMinutes = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

/** Today's calendar date in the clinic timezone, as midnight UTC (same shape as stored appointment dates). */
const clinicToday = () => {
  const s = new Intl.DateTimeFormat("en-CA", {
    timeZone: getClinicTimezone(),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return parseAppointmentDate(s);
};

const isoDay = (dateObj) => dateObj.toISOString().slice(0, 10);

/** Whole years between a date of birth and now (null if no/invalid date). */
const ageFromDob = (dob, now = new Date()) => {
  if (!dob) return null;
  const d = new Date(dob);
  if (isNaN(d.getTime())) return null;
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < d.getUTCMonth() || (now.getUTCMonth() === d.getUTCMonth() && now.getUTCDate() < d.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : null;
};

/** All slot start times in [startTime, endTime) stepping by `step` minutes, e.g. ["09:00","09:30",...]. */
const generateSlots = (startTime, endTime, step) => {
  const out = [];
  for (let m = toMinutes(startTime); m < toMinutes(endTime); m += step) out.push(fromMinutes(m));
  return out;
};

module.exports = {
  DAY_NAMES,
  TIME_RE,
  getClinicTimezone,
  getClinicHours,
  getSlotMinutes,
  generateSlots,
  clinicToday,
  isoDay,
  ageFromDob,
  parseAppointmentDate,
  slotDateTime,
  dayName,
};
