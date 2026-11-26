import { useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/ui/Icon";
import { Avatar, EmptyState, ErrorState, PageHeader, SkeletonRows } from "../../components/ui";
import { PrescriptionModal, RecordSummary } from "../../components/AppointmentParts";
import { recordsApi } from "../../api/endpoints";
import { useDocumentTitle, useLoad } from "../../utils/hooks";
import { formatDate, formatTime } from "../../utils/format";

export default function MedicalRecords() {
  useDocumentTitle("Medical Records");
  const { loading, error, data, reload } = useLoad(() => recordsApi.mine(), []);
  const [open, setOpen] = useState(null);
  const [rx, setRx] = useState(null);
  const records = data?.records || [];

  return (
    <>
      <PageHeader title="Medical Records" subtitle="Your diagnoses, medicines and tests from every completed visit." />

      {loading ? (
        <SkeletonRows n={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : records.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="file-text"
            title="No records yet"
            text="After a doctor completes your visit, your diagnosis and prescription will appear here."
            action={<Link to="/patient/appointments" className="btn btn-outline btn-sm">View my appointments</Link>}
          />
        </div>
      ) : (
        <div className="stack">
          {records.map((r) => {
            const isOpen = open === r._id;
            const doc = r.doctor;
            return (
              <article key={r._id} className="card record-card">
                <div className="row" style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
                  <Avatar name={doc?.name || r.doctorName} src={doc?.profileImage} size={48} />
                  <div className="grow">
                    <div className="appt-title">{doc?.name || r.doctorName || "Doctor"}</div>
                    <div className="appt-sub">{doc?.specialization}</div>
                    <div className="appt-meta">
                      <span><Icon name="calendar" size={15} /> {formatDate(r.appointment?.appointmentDate || r.createdAt)}</span>
                      {r.appointment?.appointmentTime && <span><Icon name="clock" size={15} /> {formatTime(r.appointment.appointmentTime)}</span>}
                    </div>
                  </div>
                  <div className="appt-actions">
                    <button className="btn btn-soft btn-sm" onClick={() => setRx(r._id)}>
                      <Icon name="printer" size={15} /> Prescription
                    </button>
                    <button className="btn btn-outline btn-sm" onClick={() => setOpen(isOpen ? null : r._id)} aria-expanded={isOpen}>
                      {isOpen ? "Hide details" : "View details"} <Icon name={isOpen ? "chevron-down" : "chevron-right"} size={15} />
                    </button>
                  </div>
                </div>
                {r.diagnosis && !isOpen && (
                  <div className="muted">
                    <b style={{ color: "var(--ink)" }}>Diagnosis:</b> {r.diagnosis}
                    {r.medicines?.length > 0 && <> &middot; {r.medicines.length} medicine{r.medicines.length > 1 ? "s" : ""}</>}
                    {r.tests?.length > 0 && <> &middot; {r.tests.length} test{r.tests.length > 1 ? "s" : ""}</>}
                  </div>
                )}
                {isOpen && (
                  <>
                    <hr className="divider" style={{ margin: 0 }} />
                    <RecordSummary record={r} />
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}

      {rx && <PrescriptionModal recordId={rx} onClose={() => setRx(null)} />}
    </>
  );
}
