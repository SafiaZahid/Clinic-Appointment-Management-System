// Appointment dates are stored as midnight UTC of the calendar day, so format them in UTC
// to avoid the day shifting for viewers in other timezones.
export const formatDate = (iso, opts) => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d)) return "-";
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
    ...opts,
  });
};

export const formatDateShort = (iso) => formatDate(iso, { weekday: undefined });

export const formatTime = (hhmm) => {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return hhmm || "-";
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
};

export const formatDateTime = (iso) => {
  if (!iso) return "-";
  const d = new Date(iso);
  return isNaN(d) ? "-" : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};

export const timeAgo = (iso) => {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return d < 7 ? `${d} day${d > 1 ? "s" : ""} ago` : formatDateShort(iso);
};

export const initials = (name = "") =>
  name
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

export const cap = (s = "") => s.charAt(0).toUpperCase() + s.slice(1);

// Today's date (YYYY-MM-DD) in the visitor's local timezone, for <input type="date" min>.
export const todayInputValue = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const roleHome = (role) =>
  ({ admin: "/admin", doctor: "/doctor", patient: "/patient" }[role] || "/");

export const STATUSES = ["pending", "approved", "rejected", "cancelled"];
export const statusLabel = (s) => cap(s || "");

export const clinic = {
  name: import.meta.env.VITE_CLINIC_NAME || "City Care Clinic",
  phone: import.meta.env.VITE_CLINIC_PHONE || "+92 42 111 222 333",
  emergency: import.meta.env.VITE_CLINIC_EMERGENCY || "1122",
};

export const safeStorage = {
  get(key, store = "local") {
    try {
      return (store === "session" ? sessionStorage : localStorage).getItem(key);
    } catch (_) {
      return null;
    }
  },
  set(key, value, store = "local") {
    try {
      (store === "session" ? sessionStorage : localStorage).setItem(key, value);
    } catch (_) {
      /* storage unavailable - app still works, just without persistence */
    }
  },
  remove(key, store = "local") {
    try {
      (store === "session" ? sessionStorage : localStorage).removeItem(key);
    } catch (_) {
      /* ignore */
    }
  },
};
