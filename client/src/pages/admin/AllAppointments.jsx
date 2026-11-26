import { useMemo, useState } from "react";
import { EmptyState, ErrorState, PageHeader, SearchBox, SkeletonRows, StatusBadge, Tabs, Avatar } from "../../components/ui";
import { AppointmentDetailsModal } from "../../components/AppointmentParts";
import { adminApi } from "../../api/endpoints";
import { useDocumentTitle, useLoad } from "../../utils/hooks";
import { STATUSES, formatDate, formatTime, statusLabel } from "../../utils/format";

export default function AllAppointments() {
  useDocumentTitle("All Appointments");
  const { loading, error, data, reload } = useLoad(() => adminApi.appointments(), []);
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(null);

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
        (!term || (a.patient?.name || "").toLowerCase().includes(term) || (a.doctor?.name || "").toLowerCase().includes(term))
    );
  }, [list, tab, q]);

  return (
    <>
      <PageHeader title="All Appointments" subtitle="Every booking across all doctors and patients." />
      <div className="toolbar">
        <Tabs label="Filter by status" value={tab} onChange={setTab} items={[{ value: "all", label: "All", count: counts.all }, ...STATUSES.map((s) => ({ value: s, label: statusLabel(s), count: counts[s] }))]} />
        <SearchBox value={q} onChange={setQ} placeholder="Search patient or doctor" />
      </div>

      {loading && !data ? (
        <SkeletonRows n={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : visible.length === 0 ? (
        <div className="card"><EmptyState icon="search" title="No appointments found" text="Try another status or search term." /></div>
      ) : (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Status</th></tr>
            </thead>
            <tbody>
              {visible.map((a) => (
                <tr key={a._id} className="clickable" tabIndex={0} onClick={() => setSelected(a)} onKeyDown={(e) => e.key === "Enter" && setSelected(a)}>
                  <td data-label="Patient">
                    <div className="row" style={{ gap: 10 }}>
                      <Avatar name={a.patient?.name} src={a.patient?.profileImage} size={34} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700 }}>{a.patient?.name || "Deleted user"}</div>
                        <div className="faint" style={{ fontSize: 12.5 }}>{a.patient?.email}</div>
                      </div>
                    </div>
                  </td>
                  <td data-label="Doctor">
                    <div style={{ fontWeight: 700 }}>{a.doctor?.name || "Deleted user"}</div>
                    <div className="faint" style={{ fontSize: 12.5 }}>{a.doctor?.specialization}</div>
                  </td>
                  <td data-label="Date">{formatDate(a.appointmentDate, { weekday: "short" })}</td>
                  <td data-label="Time">{formatTime(a.appointmentTime)}</td>
                  <td data-label="Status"><StatusBadge status={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
