import { useEffect, useMemo, useState } from "react";
import Icon from "../../components/ui/Icon";
import { ConfirmDialog } from "../../components/ui/Modal";
import { EmptyState, ErrorState, PageHeader, SearchBox, SkeletonRows, Tabs } from "../../components/ui";
import { AppointmentCard, AppointmentDetailsModal, PrescriptionModal, RecordSummary, isPastSlot } from "../../components/AppointmentParts";
import RecordFormModal from "../../components/RecordFormModal";
import { appointmentsApi, recordsApi } from "../../api/endpoints";
import { useToast } from "../../context/ToastContext";
import { useDebounced, useDocumentTitle, useLoad } from "../../utils/hooks";
import { STATUSES, formatDate, formatTime, statusLabel } from "../../utils/format";

/** Consultation record + prescription for an approved appointment, shown inside the details modal. */
function ConsultationSection({ appointment }) {
  const [state, setState] = useState({ loading: true, records: [], error: "" });
  const [form, setForm] = useState(false);
  const [rx, setRx] = useState(null);

  const load = () => {
    setState((s) => ({ ...s, loading: true }));
    recordsApi
      .forPatient(appointment.patient._id)
      .then((res) => setState({ loading: false, records: res.records, error: "" }))
      .catch((e) => setState({ loading: false, records: [], error: e.message }));
  };
  useEffect(load, [appointment._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const idOf = (r) => r.appointment?._id || r.appointment;
  const current = state.records.find((r) => idOf(r) === appointment._id);
  const previous = state.records.filter((r) => idOf(r) !== appointment._id);

  return (
    <div className="stack" style={{ gap: 12 }}>
      <hr className="divider" style={{ margin: 0 }} />
      <div className="row between" style={{ flexWrap: "wrap" }}>
        <h3>Consultation record</h3>
        {!state.loading && !state.error && (
          <div className="row-wrap" style={{ gap: 8 }}>
            {current && (
              <button className="btn btn-soft btn-sm" onClick={() => setRx(current._id)}>
                <Icon name="printer" size={14} /> Prescription
              </button>
            )}
            <button className="btn btn-primary btn-sm" onClick={() => setForm(true)}>
              <Icon name={current ? "edit" : "plus"} size={14} /> {current ? "Edit record" : "Write record"}
            </button>
          </div>
        )}
      </div>

      {state.loading ? (
        <div className="skeleton" style={{ height: 70, borderRadius: 12 }} />
      ) : state.error ? (
        <div className="alert alert-error"><Icon name="alert-triangle" size={18} /><span>{state.error}</span></div>
      ) : current ? (
        <RecordSummary record={current} />
      ) : (
        <p className="muted">No record yet. Add the diagnosis, medicines and tests after the visit; the patient will see them in their account.</p>
      )}

      {previous.length > 0 && (
        <details className="prev-visits">
          <summary>Previous visits ({previous.length})</summary>
          <ul>
            {previous.map((r) => (
              <li key={r._id}>
                <b>{formatDate(r.appointment?.appointmentDate || r.createdAt, { weekday: undefined })}</b>
                {r.diagnosis ? ` · ${r.diagnosis}` : ""}
                <span className="faint"> ({r.doctor?.name || r.doctorName})</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {form && <RecordFormModal appointment={appointment} record={current} onClose={() => setForm(false)} onSaved={load} />}
      {rx && <PrescriptionModal recordId={rx} onClose={() => setRx(null)} />}
    </div>
  );
}

export default function DoctorRequests() {
  useDocumentTitle("Appointment Requests");
  const toast = useToast();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 350);
  const { loading, error, data, reload, setData } = useLoad(() => appointmentsApi.forDoctor({ search: dq }), [dq]);
  const [tab, setTab] = useState("pending");
  const [selected, setSelected] = useState(null);
  const [reject, setReject] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const list = data?.appointments || [];
  const counts = useMemo(() => {
    const c = { all: list.length };
    STATUSES.forEach((s) => (c[s] = list.filter((a) => a.status === s).length));
    return c;
  }, [list]);
  const visible = useMemo(() => list.filter((a) => tab === "all" || a.status === tab), [list, tab]);

  const setStatus = async (a, status) => {
    setBusyId(a._id);
    try {
      const res = await appointmentsApi.setStatus(a._id, status);
      const patch = (x) => (x._id === a._id ? { ...x, status: res.appointment.status, updatedAt: res.appointment.updatedAt } : x);
      setData({ ...data, appointments: list.map(patch) });
      setSelected((s) => (s && s._id === a._id ? patch(s) : s));
      toast.success(status === "approved" ? "Appointment approved. The patient has been notified." : "Appointment rejected.");
    } catch (err) {
      toast.error(err.message);
      reload();
    } finally {
      setBusyId(null);
      setReject(null);
    }
  };

  const actions = (a) =>
    a.status === "pending" ? (
      <>
        {isPastSlot(a) && <span className="chip chip-warn">Date passed</span>}
        <button className="btn btn-success btn-sm" disabled={busyId === a._id} onClick={() => setStatus(a, "approved")}>
          <Icon name="check" size={15} strokeWidth={3} /> Approve
        </button>
        <button className="btn btn-rose-soft btn-sm" disabled={busyId === a._id} onClick={() => setReject(a)}>
          <Icon name="x" size={15} /> Reject
        </button>
      </>
    ) : null;

  return (
    <>
      <PageHeader title="Appointment Requests" subtitle="Review, approve or reject requests assigned to you." />

      <div className="toolbar">
        <Tabs label="Filter by status" value={tab} onChange={setTab} items={[...STATUSES.map((s) => ({ value: s, label: statusLabel(s), count: counts[s] })), { value: "all", label: "All", count: counts.all }]} />
        <SearchBox value={q} onChange={setQ} placeholder="Search by patient name" />
      </div>

      {loading && !data ? (
        <SkeletonRows n={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={q ? "search" : "calendar"}
            title={q ? "No patients match your search" : tab === "pending" ? "No pending requests" : "Nothing here yet"}
            text={q ? "Check the spelling or clear the search." : tab === "pending" ? "You're all caught up. New requests will appear here." : "Appointments with this status will appear here."}
            action={q ? <button className="btn btn-outline btn-sm" onClick={() => setQ("")}>Clear search</button> : null}
          />
        </div>
      ) : (
        <div className="appt-list" style={{ opacity: loading ? 0.6 : 1, transition: "opacity .2s" }}>
          {visible.map((a, i) => (
            <AppointmentCard key={a._id} appointment={a} perspective="doctor" index={i} onOpen={setSelected} actions={actions(a)} />
          ))}
        </div>
      )}

      {selected && (
        <AppointmentDetailsModal
          appointment={selected}
          perspective="doctor"
          onClose={() => setSelected(null)}
          footer={
            selected.status === "pending" ? (
              <>
                <button className="btn btn-ghost" onClick={() => setSelected(null)}>Close</button>
                <button className="btn btn-rose-soft" onClick={() => setReject(selected)}><Icon name="x" size={16} /> Reject</button>
                <button className="btn btn-success" disabled={busyId === selected._id} onClick={() => setStatus(selected, "approved")}><Icon name="check" size={16} strokeWidth={3} /> Approve</button>
              </>
            ) : (
              <button className="btn btn-ghost" onClick={() => setSelected(null)}>Close</button>
            )
          }
        >
          {selected.status === "approved" && <ConsultationSection appointment={selected} />}
        </AppointmentDetailsModal>
      )}

      {reject && (
        <ConfirmDialog
          title="Reject this request?"
          message={`${reject.patient?.name || "The patient"} will be told that you rejected the appointment on ${formatDate(reject.appointmentDate)} at ${formatTime(reject.appointmentTime)}.`}
          confirmLabel="Reject request"
          busy={busyId === reject._id}
          onConfirm={() => setStatus(reject, "rejected")}
          onClose={() => setReject(null)}
        />
      )}
    </>
  );
}
