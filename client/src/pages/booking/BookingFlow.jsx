import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Icon from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui";
import { appointmentsApi, doctorsApi } from "../../api/endpoints";
import { buildReason, useBooking } from "../../context/BookingContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { cap, formatDate, formatTime } from "../../utils/format";
import { DoctorSummary, StepDoctor, StepPatient, StepProblem, StepSchedule } from "./BookingSteps";

const STEPS = ["Patient", "Problem", "Doctor", "Date & time", "Confirm"];
const TITLES = [
  ["Who is the appointment for?", "Tell us a little about the patient."],
  ["What brings you in?", "Select the problem and how long it has been going on."],
  ["Choose your doctor", "Search by name or filter by specialization."],
  ["Pick a date and time", "Only open slots are shown."],
  ["Please confirm all info", "Check everything before sending your request."],
];

const validate = (step, d) => {
  const e = {};
  if (step === 1) {
    if (d.patientName.trim().length < 2) e.patientName = "Please enter the patient's name.";
    if (!d.gender) e.gender = "Please select a gender.";
    const age = Number(d.age);
    if (!age || age < 1 || age > 120) e.age = "Enter an age between 1 and 120.";
  }
  if (step === 2) {
    if (!d.symptoms.length && (d.note || "").trim().length < 3) e.symptoms = "Select at least one problem, or describe it below.";
    if (!d.duration) e.duration = "Please choose how long this has been going on.";
  }
  return e;
};

function Stepper({ step, onGo }) {
  return (
    <ol className="stepper" aria-label="Booking progress">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const state = n < step ? "done" : n === step ? "current" : "todo";
        return (
          <li key={label} className={`st st-${state}`} aria-current={state === "current" ? "step" : undefined}>
            <button type="button" className="st-dot" disabled={state !== "done"} onClick={() => onGo(n)} aria-label={`Step ${n}: ${label}${state === "done" ? " (completed, click to edit)" : ""}`}>
              {state === "done" ? <Icon name="check" size={16} strokeWidth={3} /> : n}
            </button>
            <span className="st-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function ReviewBlock({ icon, title, action, onAction, children }) {
  return (
    <div className="review-block">
      <span className="rv-ic"><Icon name={icon} size={20} /></span>
      <div className="grow">
        <div className="rv-title">{title}</div>
        {children}
      </div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onAction}>
        <Icon name="edit" size={14} /> {action}
      </button>
    </div>
  );
}

function Thanks({ appointment, embedded, onAnother }) {
  const doc = appointment.doctor;
  return (
    <div className="thanks">
      <svg className="thanks-check" viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="none" stroke="#10b981" strokeWidth="5" opacity="0.25" />
        <circle cx="40" cy="40" r="36" fill="#10b981" opacity="0.12" />
        <path d="M24 41l11 11 21-24" fill="none" stroke="#10b981" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="40" style={{ animation: "check-draw 0.7s 0.2s var(--ease) both" }} />
      </svg>
      <h2>Thank you!</h2>
      <p className="muted" style={{ maxWidth: 440 }}>
        Your appointment request has been sent{doc ? ` to ${doc.name}` : ""}. You'll get a notification as soon as the doctor responds.
      </p>
      <div className="thanks-sum">
        <span><Icon name="calendar" size={16} /> {formatDate(appointment.appointmentDate)}</span>
        <span><Icon name="clock" size={16} /> {formatTime(appointment.appointmentTime)}</span>
        <span className="badge badge-pending">Pending approval</span>
      </div>
      <div className="row-wrap" style={{ justifyContent: "center", marginTop: 8 }}>
        <Link to="/patient/appointments" className="btn btn-primary">My Appointments</Link>
        <Link to="/" className="btn btn-outline">Home</Link>
        <button className="btn btn-ghost" onClick={onAnother}>Book another</button>
      </div>
    </div>
  );
}

export default function BookingFlow({ embedded = false }) {
  const { draft, step, update, setStep, reset } = useBooking();
  const { user } = useAuth();

  // A booking is always for the signed-in patient's own account (name, gender and age come from it).
  useEffect(() => {
    if (user?.role !== "patient") return;
    const patch = {};
    if (draft.patientName !== user.name) patch.patientName = user.name;
    if (user.gender && draft.gender !== user.gender) patch.gender = user.gender;
    if (user.age != null && Number(draft.age) !== user.age) patch.age = user.age;
    if (Object.keys(patch).length) update(patch);
  }, [user, draft.patientName, draft.gender, draft.age]); // eslint-disable-line react-hooks/exhaustive-deps
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState(null);
  const topRef = useRef(null);
  const firstRender = useRef(true);

  const isPatient = user?.role === "patient";
  const initialSpec = params.get("specialization") || "";
  const preDoctor = params.get("doctor");

  // Pre-fill from the signed-in patient's profile (only when the draft is still empty).
  useEffect(() => {
    if (isPatient && !draft.patientName) {
      update({
        patientName: user.name,
        gender: ["male", "female", "other"].includes(user.gender) ? user.gender : draft.gender,
        age: user.age || draft.age,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPatient]);

  // "Book with Dr. X" links preselect the doctor.
  useEffect(() => {
    if (!preDoctor) return;
    let alive = true;
    doctorsApi
      .get(preDoctor)
      .then((res) => alive && draft.doctor?._id !== res.doctor._id && update({ doctor: res.doctor, date: "", time: "" }))
      .catch(() => {})
      .finally(() => alive && setParams({}, { replace: true }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preDoctor]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step, booked]);

  const goTo = (n) => {
    setErrors({});
    setSubmitError(null);
    setStep(n);
  };

  const canContinue = () => {
    if (step === 3) return !!draft.doctor;
    if (step === 4) return !!draft.date && !!draft.time;
    return true;
  };

  const next = () => {
    const e = validate(step, draft);
    setErrors(e);
    if (Object.keys(e).length) return;
    if (step === 3 && !draft.doctor) return;
    goTo(step + 1);
  };

  const confirm = async () => {
    if (!user) {
      // Keep the draft (it is already in sessionStorage) and send the visitor to sign in first.
      toast.info("Please sign in to confirm. Your details are saved.");
      navigate("/login", { state: { from: embedded ? "/patient/book" : "/book" } });
      return;
    }
    if (!isPatient) return;

    setBusy(true);
    setSubmitError(null);
    try {
      const res = await appointmentsApi.book({
        doctor: draft.doctor._id,
        appointmentDate: draft.date,
        appointmentTime: draft.time,
        reason: buildReason(draft),
      });
      toast.success("Appointment request sent.");
      setBooked(res.appointment);
      reset();
    } catch (err) {
      setSubmitError(err);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const startOver = () => {
    setBooked(null);
    reset();
  };

  const [heading, sub] = TITLES[step - 1] || TITLES[0];
  const shouldPickAnotherTime = submitError && [400, 404, 409].includes(submitError.status);

  const body = booked ? (
    <div className="book-card">
      <Thanks appointment={booked} embedded={embedded} onAnother={startOver} />
    </div>
  ) : (
    <>
      <Stepper step={step} onGo={goTo} />
      <div className="book-card" ref={topRef}>
        <div className="book-head">
          <span className="book-step">Step {step} of 5</span>
          <h2>{heading}</h2>
          <p className="muted">{sub}</p>
        </div>

        <div key={step} className="book-body page-enter">
          {step === 1 && <StepPatient draft={draft} update={update} errors={errors} />}
          {step === 2 && <StepProblem draft={draft} update={update} errors={errors} />}
          {step === 3 && <StepDoctor draft={draft} update={update} initialSpec={initialSpec} />}
          {step === 4 && (draft.doctor ? <StepSchedule draft={draft} update={update} onChangeDoctor={() => goTo(3)} /> : (
            <div className="alert alert-warn"><Icon name="info" size={18} /><span>Please choose a doctor first.</span></div>
          ))}
          {step === 5 && (
            <div className="stack" style={{ gap: 12 }}>
              <ReviewBlock icon="user" title="Patient info" action="Change info" onAction={() => goTo(1)}>
                <div className="rv-line"><b>{draft.patientName}</b></div>
                <div className="rv-line muted">{cap(draft.gender)} &middot; {draft.age} years</div>
              </ReviewBlock>
              <ReviewBlock icon="thermometer" title="Problem / reason" action="Change info" onAction={() => goTo(2)}>
                <div className="rv-line"><b>{draft.symptoms.join(", ") || "Described below"}</b></div>
                <div className="rv-line muted">Duration: {draft.duration}</div>
                {draft.note?.trim() && <div className="rv-line muted">&ldquo;{draft.note.trim()}&rdquo;</div>}
              </ReviewBlock>
              <ReviewBlock icon="users" title="Selected doctor" action="Change doctor" onAction={() => goTo(3)}>
                <div className="rv-line"><b>{draft.doctor?.name}</b></div>
                <div className="rv-line muted">{draft.doctor?.specialization} &middot; {draft.doctor?.experience ?? 0} yrs experience</div>
              </ReviewBlock>
              <ReviewBlock icon="calendar" title="Date & time" action="Change time" onAction={() => goTo(4)}>
                <div className="rv-line"><b>{formatDate(`${draft.date}T00:00:00Z`)}</b></div>
                <div className="rv-line muted">{formatTime(draft.time)}</div>
              </ReviewBlock>

              {!user && (
                <div className="alert alert-info">
                  <Icon name="lock" size={18} />
                  <span>
                    You'll be asked to <Link to="/login" state={{ from: embedded ? "/patient/book" : "/book" }}><b>sign in</b></Link> or{" "}
                    <Link to="/register" state={{ from: embedded ? "/patient/book" : "/book" }}><b>create an account</b></Link> before the request is sent. Your details stay saved.
                  </span>
                </div>
              )}
              {user && !isPatient && (
                <div className="alert alert-warn">
                  <Icon name="alert-triangle" size={18} />
                  <span>You're signed in as {user.role === "doctor" ? "a doctor" : "an admin"}. Only patient accounts can book appointments.</span>
                </div>
              )}
              {submitError && (
                <div className="alert alert-error" role="alert">
                  <Icon name="alert-triangle" size={18} />
                  <div>
                    <div><b>We couldn't book this appointment.</b></div>
                    <div>{submitError.message}</div>
                    {shouldPickAnotherTime && (
                      <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 10 }} onClick={() => goTo(4)}>
                        Choose another date or time
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="book-foot">
          {step > 1 ? (
            <button type="button" className="btn btn-ghost" onClick={() => goTo(step - 1)} disabled={busy}>
              <Icon name="arrow-left" size={16} /> Back
            </button>
          ) : (
            <span />
          )}
          {step < 5 ? (
            <button type="button" className="btn btn-primary btn-lg" onClick={next} disabled={!canContinue()}>
              {["Let's start finding a doctor now", "Let's select a doctor now", "Continue", "Last step, confirm the info now"][step - 1]}
              <Icon name="arrow-right" size={18} />
            </button>
          ) : (
            <button type="button" className={`btn btn-primary btn-lg ${busy ? "is-loading" : ""}`} onClick={confirm} disabled={busy || (user && !isPatient)}>
              {busy ? <span className="spinner" /> : <Icon name="check" size={18} strokeWidth={3} />}
              {busy ? "Sending request..." : user ? "Click to confirm the appointment" : "Sign in to confirm the appointment"}
            </button>
          )}
        </div>
      </div>
    </>
  );

  if (embedded) {
    return (
      <div className="book-wrap">
        <PageHeader title="Book an appointment" subtitle="Find the right doctor and a time that suits you." />
        {body}
      </div>
    );
  }
  return <div className="book-wrap">{body}</div>;
}
