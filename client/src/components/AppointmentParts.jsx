import { useEffect, useState } from "react";
import Icon from "./ui/Icon";
import Modal from "./ui/Modal";
import { Avatar, StatusBadge } from "./ui";
import { recordsApi } from "../api/endpoints";
import { cap, formatDate, formatDateShort, formatDateTime, formatTime, todayInputValue } from "../utils/format";

/** The booking flow stores a structured reason ("Problem: X | Duration: Y | ..."). Plain reasons still work. */
export function parseReason(reason = "") {
  const parts = reason.split(" | ").map((p) => p.trim()).filter(Boolean);
  const rows = parts.map((p) => {
    const m = /^(Problem|Duration|Notes|Patient):\s*(.*)$/i.exec(p);
    return m ? { label: cap(m[1].toLowerCase()), value: m[2] } : { label: "Reason", value: p };
  });
  return rows.length ? rows : [{ label: "Reason", value: "-" }];
}

export const reasonSummary = (reason = "") => {
  const rows = parseReason(reason);
  const problem = rows.find((r) => r.label === "Problem");
  return problem ? problem.value : rows[0].value;
};

export const isPastSlot = (a) => a.appointmentDate.slice(0, 10) < todayInputValue();

/* ---------------- Appointment card ---------------- */
export function AppointmentCard({ appointment: a, perspective, onOpen, actions, index = 0 }) {
  const other = perspective === "patient" ? a.doctor : a.patient;
  const name = other?.name || "Unknown user";
  const sub = perspective === "patient" ? other?.specialization : other?.email;
  return (
    <article className="appt-card" style={{ animationDelay: `${Math.min(index, 8) * 0.04}s` }}>
      <Avatar name={name} src={other?.profileImage} size={50} />
      <div className="appt-main">
        <div className="appt-title">{name}</div>
        {sub && <div className="appt-sub">{sub}</div>}
        <div className="appt-meta">
          <span><Icon name="calendar" size={15} /> {formatDate(a.appointmentDate)}</span>
          <span><Icon name="clock" size={15} /> {formatTime(a.appointmentTime)}</span>
        </div>
        <div className="appt-reason">{reasonSummary(a.reason)}</div>
      </div>
      <div className="appt-side">
        <StatusBadge status={a.status} />
        <div className="appt-actions">
          <button className="btn btn-outline btn-sm" onClick={() => onOpen(a)}>
            <Icon name="eye" size={15} /> Details
          </button>
          {actions}
        </div>
      </div>
    </article>
  );
}

/* ---------------- Record summary (read-only) ---------------- */
export function RecordSummary({ record }) {
  return (
    <div className="stack" style={{ gap: 14 }}>
      {record.diagnosis && (
        <div>
          <div className="label">Diagnosis</div>
          <div style={{ fontWeight: 700 }}>{record.diagnosis}</div>
        </div>
      )}
      {record.medicines?.length > 0 && (
        <div>
          <div className="label" style={{ marginBottom: 4 }}>Medicines</div>
          {record.medicines.map((m) => (
            <div key={m._id || m.name} className="med-row">
              <span className="med-ic"><Icon name="pill" size={17} /></span>
              <div>
                <div style={{ fontWeight: 800 }}>{m.name} {m.dosage && <span className="muted" style={{ fontWeight: 600 }}>&middot; {m.dosage}</span>}</div>
                <div className="muted" style={{ fontSize: 13.5 }}>
                  {[m.frequency, m.duration, m.instructions].filter(Boolean).join(" · ") || "-"}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {record.tests?.length > 0 && (
        <div>
          <div className="label" style={{ marginBottom: 4 }}>Tests advised</div>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            {record.tests.map((t) => (
              <li key={t._id || t.name} style={{ margin: "4px 0" }}>
                <b>{t.name}</b>
                {t.instructions && <span className="muted"> &ndash; {t.instructions}</span>}
                {t.result && <div className="chip" style={{ marginTop: 4 }}>Result: {t.result}</div>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {record.notes && (
        <div>
          <div className="label">Doctor's notes</div>
          <div style={{ whiteSpace: "pre-wrap" }}>{record.notes}</div>
        </div>
      )}
      {record.followUpDate && (
        <div className="alert alert-info">
          <Icon name="calendar" size={18} />
          <span>Follow-up visit on <b>{formatDate(record.followUpDate)}</b></span>
        </div>
      )}
    </div>
  );
}

/* ---------------- Prescription (printable) ---------------- */
export function PrescriptionModal({ recordId, onClose }) {
  const [state, setState] = useState({ loading: true, html: "", error: "" });

  useEffect(() => {
    let alive = true;
    recordsApi
      .prescriptionHtml(recordId)
      .then((html) => alive && setState({ loading: false, html, error: "" }))
      .catch((e) => alive && setState({ loading: false, html: "", error: e.message }));
    return () => {
      alive = false;
    };
  }, [recordId]);

  const openTab = () => {
    const url = URL.createObjectURL(new Blob([state.html], { type: "text/html" }));
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  return (
    <Modal
      title="Prescription"
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Close</button>
          <button className="btn btn-primary" onClick={openTab} disabled={!state.html}>
            <Icon name="external-link" size={16} /> Open to print or save as PDF
          </button>
        </>
      }
    >
      {state.loading ? (
        <div className="page-loader"><span className="spinner" style={{ width: 34, height: 34 }} /></div>
      ) : state.error ? (
        <div className="alert alert-error"><Icon name="alert-triangle" size={18} /><span>{state.error}</span></div>
      ) : (
        <iframe className="iframe-box" title="Prescription" srcDoc={state.html} sandbox="allow-scripts allow-modals" />
      )}
    </Modal>
  );
}

/* ---------------- Appointment details modal ---------------- */
const Person = ({ label, user, extra }) => (
  <div className="person-card">
    <Avatar name={user?.name} src={user?.profileImage} size={46} />
    <div style={{ minWidth: 0 }}>
      <div className="label" style={{ fontSize: 11.5, letterSpacing: ".08em", textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontWeight: 800 }}>{user?.name || "Unknown user"}</div>
      {extra && <div className="muted" style={{ fontSize: 13 }}>{extra}</div>}
      {user?.email && <div className="faint" style={{ fontSize: 12.5, overflowWrap: "anywhere" }}>{user.email}</div>}
    </div>
  </div>
);

export function AppointmentDetailsModal({ appointment: a, perspective, onClose, footer, children }) {
  const p = a.patient;
  const d = a.doctor;
  const reason = parseReason(a.reason);

  return (
    <Modal title="Appointment details" onClose={onClose} footer={footer}>
      <div className="stack" style={{ gap: 18 }}>
        <div className="row between" style={{ flexWrap: "wrap" }}>
          <div className="appt-meta" style={{ margin: 0, fontSize: 15 }}>
            <span><Icon name="calendar" size={16} /> {formatDate(a.appointmentDate)}</span>
            <span><Icon name="clock" size={16} /> {formatTime(a.appointmentTime)}</span>
          </div>
          <StatusBadge status={a.status} />
        </div>

        <div className="person-grid">
          {perspective !== "patient" && p && (
            <Person label="Patient" user={p} extra={[p.gender && cap(p.gender), p.age ? `${p.age} yrs` : null, p.bloodGroup && `Blood ${p.bloodGroup}`].filter(Boolean).join(" · ")} />
          )}
          {perspective !== "doctor" && d && (
            <Person label="Doctor" user={d} extra={[d.specialization, d.experience != null ? `${d.experience} yrs` : null].filter(Boolean).join(" · ")} />
          )}
        </div>

        {perspective === "doctor" && p && (p.allergies?.length > 0 || p.chronicConditions?.length > 0 || p.phone) && (
          <div className="stack" style={{ gap: 8 }}>
            {p.allergies?.length > 0 && (
              <div className="alert alert-warn">
                <Icon name="alert-triangle" size={18} />
                <span><b>Allergies:</b> {p.allergies.join(", ")}</span>
              </div>
            )}
            {p.chronicConditions?.length > 0 && (
              <div className="row-wrap" style={{ gap: 8 }}>
                <span className="label">Conditions:</span>
                {p.chronicConditions.map((c) => <span key={c} className="chip">{c}</span>)}
              </div>
            )}
            {p.phone && <div className="muted"><Icon name="phone" size={14} style={{ display: "inline", verticalAlign: "-2px" }} /> {p.phone}</div>}
          </div>
        )}

        <dl className="kv">
          {reason.map((r, i) => (
            <div key={i} style={{ display: "contents" }}>
              <dt>{r.label === "Reason" ? "Reason for visit" : r.label}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
          <dt>Requested on</dt>
          <dd>{formatDateTime(a.createdAt)}</dd>
          {a.status !== "pending" && (
            <>
              <dt>Last updated</dt>
              <dd>{formatDateTime(a.updatedAt)}</dd>
            </>
          )}
        </dl>

        {perspective === "patient" && d && d.isActive === false && (
          <div className="alert alert-warn"><Icon name="info" size={18} /><span>{d.name} is no longer available for new bookings.</span></div>
        )}
        {children}
      </div>
    </Modal>
  );
}

export { formatDateShort };
