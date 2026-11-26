import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/ui/Icon";
import { ConfirmDialog } from "../../components/ui/Modal";
import { EmptyState, ErrorState, PageHeader, SearchBox, SkeletonRows, Tabs } from "../../components/ui";
import { AppointmentCard, AppointmentDetailsModal } from "../../components/AppointmentParts";
import { appointmentsApi } from "../../api/endpoints";
import { useToast } from "../../context/ToastContext";
import { useDocumentTitle, useLoad } from "../../utils/hooks";
import { STATUSES, formatDate, formatTime, statusLabel } from "../../utils/format";

export default function MyAppointments() {
  useDocumentTitle("My Appointments");
  const toast = useToast();
  const { loading, error, data, reload, setData } = useLoad(() => appointmentsApi.mine(), []);
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  const list = data?.appointments || [];
  const counts = useMemo(() => {
    const c = { all: list.length };
    STATUSES.forEach((s) => (c[s] = list.filter((a) => a.status === s).length));
    return c;
  }, [list]);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return list.filter(
      (a) =>
        (tab === "all" || a.status === tab) &&
        (!term || `${a.doctor?.name || ""} ${a.doctor?.specialization || ""} ${a.reason}`.toLowerCase().includes(term))
    );
  }, [list, tab, q]);

  const cancel = async () => {
    setBusy(true);
    try {
      const res = await appointmentsApi.cancel(confirm._id);
      setData({ ...data, appointments: list.map((a) => (a._id === confirm._id ? { ...a, status: res.appointment.status } : a)) });
      setSelected((s) => (s && s._id === confirm._id ? { ...s, status: res.appointment.status } : s));
      toast.success("Appointment cancelled.");
      setConfirm(null);
    } catch (err) {
      toast.error(err.message);
      setConfirm(null);
      reload(); // the doctor may have just answered - show the fresh status
    } finally {
      setBusy(false);
    }
  };

  const cancelBtn = (a) =>
    a.status === "pending" ? (
      <button className="btn btn-rose-soft btn-sm" onClick={() => setConfirm(a)}>
        <Icon name="x" size={15} /> Cancel
      </button>
    ) : null;

  return (
    <>
      <PageHeader
        title="My Appointments"
        subtitle="Track every request and its status."
        actions={<Link to="/patient/book" className="btn btn-primary"><Icon name="plus" size={17} /> New appointment</Link>}
      />

      <div className="toolbar">
        <Tabs
          label="Filter by status"
          value={tab}
          onChange={setTab}
          items={[{ value: "all", label: "All", count: counts.all }, ...STATUSES.map((s) => ({ value: s, label: statusLabel(s), count: counts[s] }))]}
        />
        <SearchBox value={q} onChange={setQ} placeholder="Search doctor or reason" />
      </div>

      {loading ? (
        <SkeletonRows n={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : list.length === 0 ? (
        <div className="card">
          <EmptyState icon="calendar" title="No appointments yet" text="Book your first visit and it will appear here." action={<Link to="/patient/book" className="btn btn-primary btn-sm">Book Appointment</Link>} />
        </div>
      ) : visible.length === 0 ? (
        <div className="card">
          <EmptyState icon="search" title="Nothing matches" text="Try another status or clear the search." action={<button className="btn btn-outline btn-sm" onClick={() => { setTab("all"); setQ(""); }}>Clear filters</button>} />
        </div>
      ) : (
        <div className="appt-list">
          {visible.map((a, i) => (
            <AppointmentCard key={a._id} appointment={a} perspective="patient" index={i} onOpen={setSelected} actions={cancelBtn(a)} />
          ))}
        </div>
      )}

      {selected && (
        <AppointmentDetailsModal
          appointment={selected}
          perspective="patient"
          onClose={() => setSelected(null)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setSelected(null)}>Close</button>
              {selected.status === "pending" && (
                <button className="btn btn-rose-soft" onClick={() => setConfirm(selected)}><Icon name="x" size={16} /> Cancel appointment</button>
              )}
            </>
          }
        />
      )}

      {confirm && (
        <ConfirmDialog
          title="Cancel this appointment?"
          message={`Your request with ${confirm.doctor?.name || "the doctor"} on ${formatDate(confirm.appointmentDate)} at ${formatTime(confirm.appointmentTime)} will be cancelled. You can book again any time.`}
          confirmLabel="Yes, cancel it"
          busy={busy}
          onConfirm={cancel}
          onClose={() => setConfirm(null)}
        />
      )}
    </>
  );
}
