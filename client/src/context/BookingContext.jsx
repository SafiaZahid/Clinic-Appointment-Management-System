import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { safeStorage } from "../utils/format";
import { useAuth } from "./AuthContext";

// The booking draft lives in sessionStorage so it survives the login/register redirect and page reloads.
const KEY = "clinic_booking_draft";

export const SYMPTOMS = [
  "Fever",
  "Cough or cold",
  "Headache",
  "Chest pain",
  "Breathing difficulty",
  "Stomach pain",
  "Skin rash",
  "Joint or back pain",
  "Dizziness",
  "Check-up",
  "Follow-up visit",
  "Other",
];
export const DURATIONS = ["Today", "1-3 days", "4-7 days", "1-2 weeks", "More than 2 weeks", "Ongoing / long term"];

export const emptyDraft = () => ({
  patientName: "",
  gender: "",
  age: 30,
  symptoms: [],
  duration: "",
  note: "",
  doctor: null,
  date: "",
  time: "",
});

// Privacy: a draft that nobody has touched for this long is thrown away (shared lab PCs).
const DRAFT_TTL_MS = 15 * 60 * 1000;

const load = () => {
  try {
    const raw = safeStorage.get(KEY, "session");
    if (!raw) return { step: 1, draft: emptyDraft() };
    const parsed = JSON.parse(raw);
    if (!parsed.ts || Date.now() - parsed.ts > DRAFT_TTL_MS) {
      safeStorage.remove(KEY, "session");
      return { step: 1, draft: emptyDraft() };
    }
    return {
      step: Math.min(Math.max(Number(parsed.step) || 1, 1), 5),
      draft: { ...emptyDraft(), ...(parsed.draft || {}) },
    };
  } catch (_) {
    return { step: 1, draft: emptyDraft() };
  }
};

const BookingContext = createContext(null);

export function BookingProvider({ children }) {
  const [state, setState] = useState(load);

  useEffect(() => {
    const blank = JSON.stringify(state.draft) === JSON.stringify(emptyDraft()) && state.step === 1;
    if (blank) safeStorage.remove(KEY, "session");
    else safeStorage.set(KEY, JSON.stringify({ ...state, ts: Date.now() }), "session");
  }, [state]);

  // Expire an untouched draft while the page stays open.
  useEffect(() => {
    const t = setInterval(() => {
      const raw = safeStorage.get(KEY, "session");
      if (!raw) return;
      try {
        if (Date.now() - (JSON.parse(raw).ts || 0) > DRAFT_TTL_MS) {
          safeStorage.remove(KEY, "session");
          setState({ step: 1, draft: emptyDraft() });
        }
      } catch (_) {}
    }, 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const update = useCallback((patch) => setState((s) => ({ ...s, draft: { ...s.draft, ...patch } })), []);
  const setStep = useCallback((step) => setState((s) => ({ ...s, step })), []);
  const reset = useCallback(() => {
    safeStorage.remove(KEY, "session");
    setState({ step: 1, draft: emptyDraft() });
  }, []);

  // Never carry one person's draft over to another account: clear it on logout or when a different user signs in.
  // (guest -> user keeps the draft: that is the "log in to confirm" flow.)
  const { user } = useAuth();
  const uid = user?._id || null;
  const prevUid = useRef(uid);
  useEffect(() => {
    if (prevUid.current && prevUid.current !== uid) reset();
    prevUid.current = uid;
  }, [uid, reset]);

  const value = useMemo(
    () => ({ draft: state.draft, step: state.step, update, setStep, reset }),
    [state, update, setStep, reset]
  );
  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}

export const useBooking = () => useContext(BookingContext);

/** Turns the structured draft into the single `reason` string the API stores. */
export const buildReason = (d) => {
  const parts = [];
  if (d.symptoms.length) parts.push(`Problem: ${d.symptoms.join(", ")}`);
  if (d.duration) parts.push(`Duration: ${d.duration}`);
  if (d.note && d.note.trim()) parts.push(`Notes: ${d.note.trim()}`);
  const who = [d.patientName.trim(), d.gender, d.age ? `${d.age} yrs` : ""].filter(Boolean).join(", ");
  if (who) parts.push(`Patient: ${who}`);
  return parts.join(" | ");
};
