import { useEffect, useMemo, useState } from "react";
import Icon from "../../components/ui/Icon";
import { Avatar, ErrorState, Field, SearchBox } from "../../components/ui";
import { doctorsApi } from "../../api/endpoints";
import { DURATIONS, SYMPTOMS } from "../../context/BookingContext";
import { useAuth } from "../../context/AuthContext";
import { useDebounced } from "../../utils/hooks";
import { formatDate, formatTime, todayInputValue } from "../../utils/format";

const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

const fee = (n) => (typeof n === "number" ? `Rs ${n.toLocaleString("en-PK")}` : null);

/* ---------------- Step 1: patient ---------------- */
export function StepPatient({ draft, update, errors }) {
  const { user } = useAuth();
  const own = user?.role === "patient";
  const lockGender = own && !!user.gender;
  const lockAge = own && user.age != null;
  const setAge = (n) => update({ age: Math.min(120, Math.max(1, n)) });
  return (
    <div className="stack" style={{ gap: 22 }}>
      {own && (
        <div className="alert alert-info">
          <Icon name="info" size={18} />
          <span>This appointment is for <b>your own account</b>. To book for someone else, they need to create their own account, so records and allergy checks stay with the right person.</span>
        </div>
      )}
      <Field label="Patient name" htmlFor="b-name" error={errors.patientName}>
        <input id="b-name" className="input" placeholder="Full name of the patient" value={draft.patientName} onChange={(e) => update({ patientName: e.target.value })} aria-invalid={!!errors.patientName} autoComplete="name" disabled={own} />
      </Field>

      <div className="field">
        <span className="label" id="b-gender-l">Gender</span>
        <div className="choice-row" role="radiogroup" aria-labelledby="b-gender-l">
          {GENDERS.map((g) => (
            <button key={g.value} type="button" role="radio" aria-checked={draft.gender === g.value} className={`choice ${draft.gender === g.value ? "is-selected" : ""}`} onClick={() => update({ gender: g.value })} disabled={lockGender}>
              {draft.gender === g.value && <Icon name="check" size={16} strokeWidth={3} />}
              {g.label}
            </button>
          ))}
        </div>
        {errors.gender && <span className="error-text" role="alert">{errors.gender}</span>}
      </div>

      <div className="field">
        <label htmlFor="b-age">Age</label>
        <div className="age-stepper">
          <button type="button" className="btn btn-outline btn-icon" onClick={() => setAge((Number(draft.age) || 1) - 1)} aria-label="Decrease age" disabled={lockAge}>
            <Icon name="minus" size={18} />
          </button>
          <input id="b-age" className="input age-input" inputMode="numeric" value={draft.age} onChange={(e) => update({ age: e.target.value === "" ? "" : Math.min(120, Number(e.target.value.replace(/\D/g, "")) || 0) })} aria-invalid={!!errors.age} disabled={lockAge} />
          <button type="button" className="btn btn-outline btn-icon" onClick={() => setAge((Number(draft.age) || 0) + 1)} aria-label="Increase age" disabled={lockAge}>
            <Icon name="plus" size={18} />
          </button>
          <span className="muted">years</span>
        </div>
        {errors.age && <span className="error-text" role="alert">{errors.age}</span>}
      </div>
    </div>
  );
}

/* ---------------- Step 2: problem ---------------- */
export function StepProblem({ draft, update, errors }) {
  const toggle = (s) => update({ symptoms: draft.symptoms.includes(s) ? draft.symptoms.filter((x) => x !== s) : [...draft.symptoms, s] });
  return (
    <div className="stack" style={{ gap: 22 }}>
      <div className="field">
        <span className="label" id="b-sym-l">What's the problem? <span className="faint">(choose all that apply)</span></span>
        <div className="tag-grid" role="group" aria-labelledby="b-sym-l">
          {SYMPTOMS.map((s) => {
            const on = draft.symptoms.includes(s);
            return (
              <button key={s} type="button" aria-pressed={on} className={`choice tag ${on ? "is-selected" : ""}`} onClick={() => toggle(s)}>
                {on && <Icon name="check" size={15} strokeWidth={3} />}
                {s}
              </button>
            );
          })}
        </div>
        {errors.symptoms && <span className="error-text" role="alert">{errors.symptoms}</span>}
      </div>

      <div className="field">
        <span className="label" id="b-dur-l">For how long?</span>
        <div className="tag-grid" role="radiogroup" aria-labelledby="b-dur-l">
          {DURATIONS.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={draft.duration === d} className={`choice tag ${draft.duration === d ? "is-selected" : ""}`} onClick={() => update({ duration: d })}>
              {d}
            </button>
          ))}
        </div>
        {errors.duration && <span className="error-text" role="alert">{errors.duration}</span>}
      </div>

      <Field label="Anything else the doctor should know? (optional)" htmlFor="b-note" hint={`${(draft.note || "").length}/300`}>
        <textarea id="b-note" className="textarea" autoComplete="off" maxLength={300} placeholder="e.g. chest tightness after climbing stairs, taking blood-pressure medicine" value={draft.note} onChange={(e) => update({ note: e.target.value })} />
      </Field>
    </div>
  );
}

/* ---------------- Step 3: doctor ---------------- */
export function StepDoctor({ draft, update, initialSpec = "" }) {
  const [q, setQ] = useState("");
  const [spec, setSpec] = useState(initialSpec);
  const [specs, setSpecs] = useState([]);
  const [state, setState] = useState({ loading: true, items: [], error: "" });
  const [retry, setRetry] = useState(0);
  const dq = useDebounced(q, 300);

  useEffect(() => {
    doctorsApi
      .list()
      .then((r) => setSpecs([...new Set(r.doctors.map((d) => d.specialization).filter(Boolean))].sort()))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    doctorsApi
      .list({ search: dq, specialization: spec })
      .then((r) => alive && setState({ loading: false, items: r.doctors, error: "" }))
      .catch((e) => alive && setState({ loading: false, items: [], error: e.message }));
    return () => {
      alive = false;
    };
  }, [dq, spec, retry]);

  const pick = (d) => {
    if (draft.doctor?._id === d._id) return;
    update({ doctor: d, date: "", time: "" }); // a different doctor means a different schedule
  };

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="row-wrap">
        <div className="grow" style={{ minWidth: 220 }}>
          <SearchBox value={q} onChange={setQ} placeholder="Search by doctor name or specialty" />
        </div>
        <select className="select" style={{ width: "auto", minWidth: 190 }} value={spec} onChange={(e) => setSpec(e.target.value)} aria-label="Filter by specialization">
          <option value="">All specializations</option>
          {specs.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {state.loading ? (
        <div className="doctor-list">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton" style={{ height: 96, borderRadius: 16 }} />
          ))}
        </div>
      ) : state.error ? (
        <ErrorState message={state.error} onRetry={() => setRetry((n) => n + 1)} />
      ) : state.items.length === 0 ? (
        <div className="empty">
          <span className="empty-ic"><Icon name="search" size={26} /></span>
          <h3>No doctors found</h3>
          <p>Try a different name or clear the specialization filter.</p>
          <button className="btn btn-outline btn-sm" onClick={() => { setQ(""); setSpec(""); }}>Clear filters</button>
        </div>
      ) : (
        <div className="doctor-list" role="radiogroup" aria-label="Doctors">
          {state.items.map((d) => {
            const on = draft.doctor?._id === d._id;
            return (
              <button key={d._id} type="button" role="radio" aria-checked={on} className={`doctor-pick ${on ? "is-selected" : ""}`} onClick={() => pick(d)}>
                <Avatar name={d.name} src={d.profileImage} size={56} />
                <span className="dp-main">
                  <span className="dp-name">{d.name}</span>
                  <span className="dp-spec">{d.specialization}</span>
                  <span className="dp-meta">
                    <span><Icon name="award" size={14} /> {d.experience ?? 0} years experience</span>
                    {fee(d.consultationFee) && <span>{fee(d.consultationFee)}</span>}
                    {d.languages?.length > 0 && <span><Icon name="globe" size={14} /> {d.languages.join(", ")}</span>}
                  </span>
                </span>
                <span className="dp-check" aria-hidden="true">
                  <Icon name="check" size={16} strokeWidth={3} />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------- Step 4: date & time ---------------- */
const groupSlots = (slots) => {
  const groups = [
    { label: "Morning", items: [] },
    { label: "Afternoon", items: [] },
    { label: "Evening", items: [] },
  ];
  slots.forEach((t) => {
    const h = Number(t.slice(0, 2));
    groups[h < 12 ? 0 : h < 17 ? 1 : 2].items.push(t);
  });
  return groups.filter((g) => g.items.length);
};

export function DoctorSummary({ doctor, onChange }) {
  return (
    <div className="doctor-summary">
      <Avatar name={doctor.name} src={doctor.profileImage} size={50} />
      <div className="grow">
        <div className="dp-name">{doctor.name}</div>
        <div className="dp-spec">{doctor.specialization} &middot; {doctor.experience ?? 0} yrs</div>
      </div>
      {onChange && (
        <button type="button" className="btn btn-outline btn-sm" onClick={onChange}>
          Change doctor
        </button>
      )}
    </div>
  );
}

export function StepSchedule({ draft, update, onChangeDoctor }) {
  const doctor = draft.doctor;
  const [info, setInfo] = useState(null);
  const [slots, setSlots] = useState({ loading: false, list: [], message: "", error: "", onLeave: false });
  const [retry, setRetry] = useState(0);
  const min = todayInputValue();

  // Doctor details: next free slot and upcoming leave.
  useEffect(() => {
    let alive = true;
    setInfo(null);
    doctorsApi
      .get(doctor._id)
      .then((res) => {
        if (!alive) return;
        setInfo(res);
        if (!draft.date && res.nextAvailable) update({ date: res.nextAvailable.date });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctor._id]);

  // A draft saved on an earlier day may hold a date that is now in the past.
  useEffect(() => {
    if (draft.date && draft.date < min) update({ date: "", time: "" });
  }, [draft.date, min, update]);

  useEffect(() => {
    if (!draft.date || draft.date < min) {
      setSlots({ loading: false, list: [], message: "", error: "", onLeave: false });
      return;
    }
    let alive = true;
    setSlots((s) => ({ ...s, loading: true, error: "" }));
    doctorsApi
      .slots(doctor._id, draft.date)
      .then((res) => {
        if (!alive) return;
        setSlots({ loading: false, list: res.slots || [], message: res.message || "", error: "", onLeave: !!res.onLeave });
        if (draft.time && !(res.slots || []).includes(draft.time)) update({ time: "" });
      })
      .catch((e) => alive && setSlots({ loading: false, list: [], message: "", error: e.message, onLeave: false }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctor._id, draft.date, retry]);

  const groups = useMemo(() => groupSlots(slots.list), [slots.list]);
  const next = info?.nextAvailable;
  const leaves = info?.upcomingLeaves || [];

  return (
    <div className="stack" style={{ gap: 20 }}>
      <DoctorSummary doctor={doctor} onChange={onChangeDoctor} />

      {leaves.length > 0 && (
        <div className="alert alert-warn">
          <Icon name="coffee" size={18} />
          <span>
            {doctor.name} will be on leave: {leaves.slice(0, 2).map((l) => `${formatDate(l.fromDate, { weekday: undefined })} to ${formatDate(l.toDate, { weekday: undefined })}`).join(" and ")}.
          </span>
        </div>
      )}

      <div className="row-wrap" style={{ alignItems: "flex-end" }}>
        <Field label="Choose a date" htmlFor="b-date">
          <input id="b-date" type="date" className="input" min={min} max={todayInputValue(120)} value={draft.date} onChange={(e) => update({ date: e.target.value, time: "" })} style={{ minWidth: 200 }} />
        </Field>
        {next && draft.date !== next.date && (
          <button type="button" className="btn btn-soft" onClick={() => update({ date: next.date, time: next.time })}>
            <Icon name="clock" size={16} /> Next available: {formatDate(`${next.date}T00:00:00Z`, { weekday: undefined })}, {formatTime(next.time)}
          </button>
        )}
      </div>

      <div className="field">
        <span className="label">Available time slots</span>
        {!draft.date ? (
          <p className="muted">Pick a date to see open times.</p>
        ) : slots.loading ? (
          <div className="slot-grid">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 44, borderRadius: 12 }} />
            ))}
          </div>
        ) : slots.error ? (
          <ErrorState message={slots.error} onRetry={() => setRetry((n) => n + 1)} />
        ) : slots.list.length === 0 ? (
          <div className={`alert ${slots.onLeave ? "alert-warn" : "alert-info"}`}>
            <Icon name={slots.onLeave ? "coffee" : "info"} size={18} />
            <span>{slots.message || "No slots left on this day. Please choose another date."}</span>
          </div>
        ) : (
          <div className="stack" style={{ gap: 14 }}>
            {groups.map((g) => (
              <div key={g.label}>
                <div className="slot-group">{g.label}</div>
                <div className="slot-grid" role="radiogroup" aria-label={`${g.label} slots`}>
                  {g.items.map((t) => (
                    <button key={t} type="button" role="radio" aria-checked={draft.time === t} className={`slot ${draft.time === t ? "is-selected" : ""}`} onClick={() => update({ time: t })}>
                      {formatTime(t)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
