import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/ui/Icon";
import { ConfirmDialog } from "../../components/ui/Modal";
import { Avatar, EmptyState, ErrorState, SkeletonCards, SkeletonRows, StatCard } from "../../components/ui";
import { AppointmentCard, AppointmentDetailsModal } from "../../components/AppointmentParts";
import { appointmentsApi } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useDocumentTitle, useLoad } from "../../utils/hooks";
import { formatDate, formatTime, todayInputValue } from "../../utils/format";

export default function DoctorDashboard() {
  useDocumentTitle("Dashboard");
  const { user } = useAuth();
  const toast = useToast();
  const { loading, error, data, reload, setData } = useLoad(async () => {
    const [stats, list] = await Promise.all([appointmentsApi.doctorStats(), appointmentsApi.forDoctor()]);
    return { stats: stats.stats, list: list.appointments };
  }, []);
  const [selected, setSelected] = useState(null);
  const [reject, setReject] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const today = todayInputValue();
  const { pending, upcoming } = useMemo(() => {
    const list = data?.list || [];
    const byDate = (a, b) => (a.appointmentDate + a.appointmentTime).localeCompare(b.appointmentDate + b.appointmentTime);
    return {
      pending: list.filter((a) => a.status === "pending").sort(byDate),
      upcoming: list.filter((a) => a.status === "approved" && a.appointmentDate.slice(0, 10) >= today).sort(byDate),
    };
  }, [data, today]);

  const setStatus = async (a, status) => {
    setBusyId(a._id);
    try {
      await appointmentsApi.setStatus(a._id, status);
      toast.success(status === "approved" ? "Appointment approved." : "Appointment rejected.");
      setSelected(null);
      reload();
    } catch (err) {
      toast.error(err.message);
      reload();
    } finally {
      setBusyId(null);
      setReject(null);
    }
  };

  const actions = (a) => (
    <>
      <button className="btn btn-success btn-sm" disabled={busyId === a._id} onClick={() => setStatus(a, "approved")}><Icon name="check" size={15} strokeWidth={3} /> Approve</button>
      <button className="btn btn-rose-soft btn-sm" disabled={busyId === a._id} onClick={() => setReject(a)}><Icon name="x" size={15} /> Reject</button>
    </>
  );

  const s = data?.stats;
  return (
    <>
      <div className="welcome">
        <div className="row" style={{ gap: 18 }}>
          <Avatar name={user.name} src={user.profileImage} size={72} />
          <div>
            <h2>{user.name}</h2>
            <p style={{ marginTop: 2 }}>
              {user.specialization || "Doctor"} &middot; {user.experience ?? 0} years experience
              {typeof user.consultationFee === "number" && <> &middot; Rs {user.consultationFee.toLocaleString("en-PK")}</>}
            </p>
            {user.languages?.length > 0 && <p style={{ marginTop: 4, fontSize: 13.5 }}>Speaks {user.languages.join(", ")}</p>}
          </div>
        </div>
        <Link to="/doctor/appointments" className="btn btn-light btn-lg"><Icon name="clipboard" size={18} /> View requests</Link>
      </div>

      {loading && !data ? (
        <>
          <SkeletonCards n={5} h={96} />
          <SkeletonRows n={3} />
        </>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <>
          <div className="stat-grid">
            <StatCard icon="calendar" label="Total appointments" value={s.totalAppointments} tone="teal" delay={0} />
            <StatCard icon="clock" label="Pending" value={s.byStatus.pending} tone="amber" delay={1} />
            <StatCard icon="check-circle" label="Approved" value={s.byStatus.approved} tone="green" delay={2} />
            <StatCard icon="x-circle" label="Rejected" value={s.byStatus.rejected} tone="rose" delay={3} />
            <StatCard icon="x" label="Cancelled" value={s.byStatus.cancelled} tone="slate" delay={4} />
          </div>

          <div className="dash-grid">
            <section>
              <div className="section-title">
                <h2>Waiting for your response</h2>
                <Link to="/doctor/appointments" className="btn btn-ghost btn-sm">All requests <Icon name="arrow-right" size={15} /></Link>
              </div>
              {pending.length === 0 ? (
                <div className="card"><EmptyState icon="check-circle" title="You're all caught up" text="There are no pending requests right now." /></div>
              ) : (
                <div className="appt-list">
                  {pending.slice(0, 5).map((a, i) => (
                    <AppointmentCard key={a._id} appointment={a} perspective="doctor" index={i} onOpen={setSelected} actions={actions(a)} />
                  ))}
                </div>
              )}
            </section>

            <aside>
              <div className="section-title"><h2>Upcoming visits</h2></div>
              <div className="card card-pad">
                {upcoming.length === 0 ? (
                  <p className="muted">No approved visits coming up.</p>
                ) : (
                  <div className="stack" style={{ gap: 12 }}>
                    {upcoming.slice(0, 5).map((a) => (
                      <button key={a._id} className="mini-appt" onClick={() => setSelected(a)}>
                        <Avatar name={a.patient?.name} src={a.patient?.profileImage} size={38} />
                        <span style={{ minWidth: 0, textAlign: "left" }}>
                          <span className="mini-name">{a.patient?.name}</span>
                          <span className="mini-when">{formatDate(a.appointmentDate, { weekday: "short", year: undefined })} &middot; {formatTime(a.appointmentTime)}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          </div>
        </>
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
                <button className="btn btn-success" onClick={() => setStatus(selected, "approved")}><Icon name="check" size={16} strokeWidth={3} /> Approve</button>
              </>
            ) : (
              <>
                <Link to="/doctor/appointments" className="btn btn-soft">Open in requests</Link>
                <button className="btn btn-ghost" onClick={() => setSelected(null)}>Close</button>
              </>
            )
          }
        />
      )}

      {reject && (
        <ConfirmDialog
          title="Reject this request?"
          message={`${reject.patient?.name || "The patient"} will be told that you rejected the appointment on ${formatDate(reject.appointmentDate)}.`}
          confirmLabel="Reject request"
          busy={busyId === reject._id}
          onConfirm={() => setStatus(reject, "rejected")}
          onClose={() => setReject(null)}
        />
      )}
    </>
  );
}
