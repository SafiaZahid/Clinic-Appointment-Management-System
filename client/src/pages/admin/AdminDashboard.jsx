import { useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/ui/Icon";
import { EmptyState, ErrorState, PageHeader, SkeletonCards, SkeletonRows, StatCard } from "../../components/ui";
import { AppointmentCard, AppointmentDetailsModal } from "../../components/AppointmentParts";
import { adminApi } from "../../api/endpoints";
import { useDocumentTitle, useLoad } from "../../utils/hooks";
import { STATUSES, statusLabel } from "../../utils/format";

const TONE = { pending: "amber", approved: "green", rejected: "rose", cancelled: "slate" };

export default function AdminDashboard() {
  useDocumentTitle("Admin Dashboard");
  const { loading, error, data, reload } = useLoad(async () => {
    const [s, a] = await Promise.all([adminApi.stats(), adminApi.appointments()]);
    return { stats: s.stats, recent: a.appointments.slice(0, 5) };
  }, []);

  const [selected, setSelected] = useState(null);
  const s = data?.stats;
  const total = s?.totalAppointments || 0;

  return (
    <>
      <PageHeader
        title="Clinic overview"
        subtitle="Everything happening across the clinic."
        actions={<Link to="/admin/users" className="btn btn-primary"><Icon name="user-plus" size={17} /> Add doctor</Link>}
      />
      {loading && !data ? (
        <>
          <SkeletonCards n={3} h={96} />
          <SkeletonRows n={3} />
        </>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <>
          <div className="stat-grid">
            <StatCard icon="users" label="Patients" value={s.totalPatients} tone="teal" delay={0} />
            <StatCard icon="activity" label="Doctors" value={s.totalDoctors} tone="blue" delay={1} />
            <StatCard icon="calendar" label="Appointments" value={s.totalAppointments} tone="rose" delay={2} />
          </div>

          <div className="dash-grid">
            <section>
              <div className="section-title">
                <h2>Recent appointments</h2>
                <Link to="/admin/appointments" className="btn btn-ghost btn-sm">View all <Icon name="arrow-right" size={15} /></Link>
              </div>
              {data.recent.length === 0 ? (
                <div className="card"><EmptyState icon="calendar" title="No appointments yet" text="Bookings made by patients will show up here." /></div>
              ) : (
                <div className="appt-list">
                  {data.recent.map((a, i) => (
                    <AppointmentCard key={a._id} appointment={a} perspective="admin" index={i} onOpen={() => setSelected(a)} />
                  ))}
                </div>
              )}
            </section>

            <aside>
              <div className="section-title"><h2>By status</h2></div>
              <div className="card card-pad stack" style={{ gap: 16 }}>
                {STATUSES.map((st) => {
                  const n = s.appointmentsByStatus[st] || 0;
                  const pct = total ? Math.round((n / total) * 100) : 0;
                  return (
                    <div key={st}>
                      <div className="row between" style={{ marginBottom: 6, fontWeight: 700, fontSize: 14 }}>
                        <span>{statusLabel(st)}</span>
                        <span className="muted">{n} &middot; {pct}%</span>
                      </div>
                      <div className="bar"><span className={`bar-fill tone-${TONE[st]}`} style={{ width: `${pct}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            </aside>
          </div>
        </>
      )}

      {selected && (
        <AppointmentDetailsModal
          appointment={selected}
          perspective="admin"
          onClose={() => setSelected(null)}
          footer={<button className="btn btn-ghost" onClick={() => setSelected(null)}>Close</button>}
        />
      )}
    </>
  );
}
