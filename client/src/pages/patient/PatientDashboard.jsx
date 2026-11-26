import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/ui/Icon";
import { EmptyState, ErrorState, PageHeader, SkeletonCards, SkeletonRows, StatCard } from "../../components/ui";
import { AppointmentCard, AppointmentDetailsModal } from "../../components/AppointmentParts";
import { appointmentsApi } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useLoad, useDocumentTitle } from "../../utils/hooks";
import { formatDate, formatTime, todayInputValue } from "../../utils/format";

export default function PatientDashboard() {
  useDocumentTitle("Dashboard");
  const { user } = useAuth();
  const { loading, error, data, reload } = useLoad(() => appointmentsApi.mine(), []);
  const [selected, setSelected] = useState(null);

  const list = data?.appointments || [];
  const counts = useMemo(() => {
    const c = { total: list.length, pending: 0, approved: 0, rejected: 0, cancelled: 0 };
    list.forEach((a) => (c[a.status] += 1));
    return c;
  }, [list]);

  const today = todayInputValue();
  const upcoming = useMemo(
    () =>
      list
        .filter((a) => ["pending", "approved"].includes(a.status) && a.appointmentDate.slice(0, 10) >= today)
        .sort((a, b) => (a.appointmentDate + a.appointmentTime).localeCompare(b.appointmentDate + b.appointmentTime)),
    [list, today]
  );
  const next = upcoming[0];
  const profileIncomplete = !user.bloodGroup || !user.dateOfBirth || user.allergies === undefined;

  return (
    <>
      <div className="welcome">
        <div>
          <h2>Hello, {user.name.split(" ")[0]}</h2>
          <p>
            {next
              ? `Your next visit is on ${formatDate(next.appointmentDate)} at ${formatTime(next.appointmentTime)}.`
              : "Need to see a doctor? Pick a specialist and a time that suits you."}
          </p>
        </div>
        <Link to="/patient/book" className="btn btn-light btn-lg">
          <Icon name="plus" size={18} /> Book Appointment
        </Link>
      </div>

      {loading ? (
        <>
          <SkeletonCards n={5} h={96} />
          <SkeletonRows n={3} />
        </>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <>
          <div className="stat-grid">
            <StatCard icon="calendar" label="Total appointments" value={counts.total} tone="teal" delay={0} />
            <StatCard icon="clock" label="Pending" value={counts.pending} tone="amber" delay={1} />
            <StatCard icon="check-circle" label="Approved" value={counts.approved} tone="green" delay={2} />
            <StatCard icon="x-circle" label="Rejected" value={counts.rejected} tone="rose" delay={3} />
            <StatCard icon="x" label="Cancelled" value={counts.cancelled} tone="slate" delay={4} />
          </div>

          <div className="dash-grid">
            <section>
              <div className="section-title">
                <h2>Upcoming appointments</h2>
                <Link to="/patient/appointments" className="btn btn-ghost btn-sm">View all <Icon name="arrow-right" size={15} /></Link>
              </div>
              {upcoming.length === 0 ? (
                <div className="card">
                  <EmptyState
                    icon="calendar"
                    title="No upcoming appointments"
                    text="When you book a visit, it will show up here with its status."
                    action={<Link to="/patient/book" className="btn btn-primary btn-sm">Book your first visit</Link>}
                  />
                </div>
              ) : (
                <div className="appt-list">
                  {upcoming.slice(0, 3).map((a, i) => (
                    <AppointmentCard key={a._id} appointment={a} perspective="patient" index={i} onOpen={setSelected} />
                  ))}
                </div>
              )}
            </section>

            <aside className="stack">
              <div className="card card-pad">
                <h3 style={{ marginBottom: 12 }}>Quick actions</h3>
                <div className="stack" style={{ gap: 10 }}>
                  <Link to="/patient/book" className="btn btn-soft btn-block" style={{ justifyContent: "flex-start" }}><Icon name="plus" size={17} /> Book an appointment</Link>
                  <Link to="/patient/records" className="btn btn-soft btn-block" style={{ justifyContent: "flex-start" }}><Icon name="file-text" size={17} /> View prescriptions</Link>
                  <Link to="/patient/profile" className="btn btn-soft btn-block" style={{ justifyContent: "flex-start" }}><Icon name="heart" size={17} /> Update health profile</Link>
                </div>
              </div>
              {profileIncomplete && (
                <div className="alert alert-info">
                  <Icon name="heart" size={18} />
                  <span>
                    Add your blood group, allergies and emergency contact so doctors can care for you safely.{" "}
                    <Link to="/patient/profile"><b>Complete profile</b></Link>
                  </span>
                </div>
              )}
            </aside>
          </div>
        </>
      )}

      {selected && <AppointmentDetailsModal appointment={selected} perspective="patient" onClose={() => setSelected(null)} />}
    </>
  );
}
