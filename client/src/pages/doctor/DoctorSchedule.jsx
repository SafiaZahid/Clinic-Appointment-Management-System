import { useEffect, useState } from "react";
import Icon from "../../components/ui/Icon";
import { ConfirmDialog } from "../../components/ui/Modal";
import { EmptyState, ErrorState, Field, PageHeader, SkeletonRows } from "../../components/ui";
import { doctorsApi } from "../../api/endpoints";
import { useToast } from "../../context/ToastContext";
import { useDocumentTitle, useLoad } from "../../utils/hooks";
import { formatDate, todayInputValue } from "../../utils/format";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function Availability() {
  const toast = useToast();
  const { loading, error, data, reload } = useLoad(() => doctorsApi.myAvailability(), []);
  const [form, setForm] = useState({ days: DAYS.slice(0, 5), start: "09:00", end: "17:00" });
  const [custom, setCustom] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    const a = data?.availability;
    if (a && a.availableDays?.length) {
      setCustom(true);
      setForm({ days: a.availableDays, start: a.startTime, end: a.endTime });
    }
  }, [data]);

  const toggle = (d) => {
    setErr("");
    setForm((f) => ({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] }));
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.days.length) return setErr("Choose at least one working day.");
    if (!form.start || !form.end || form.start >= form.end) return setErr("The start time must be earlier than the end time.");
    setBusy(true);
    setErr("");
    try {
      await doctorsApi.saveAvailability({ availableDays: form.days, startTime: form.start, endTime: form.end });
      setCustom(true);
      toast.success("Your working hours were saved. Patients will only see slots inside them.");
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card card-pad">
      <div className="section-title">
        <h2>Working days & hours</h2>
        {custom ? <span className="badge badge-active">Custom schedule</span> : <span className="badge badge-pending">Clinic default</span>}
      </div>
      {!custom && !loading && !error && (
        <div className="alert alert-info" style={{ marginBottom: 16 }}>
          <Icon name="info" size={18} />
          <span>You haven't set a schedule yet, so the clinic's default hours apply. Save one below to control exactly when patients can book you.</span>
        </div>
      )}
      {loading ? (
        <SkeletonRows n={2} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <form onSubmit={save} className="stack" style={{ gap: 18 }} noValidate>
          {err && <div className="alert alert-error" role="alert"><Icon name="alert-triangle" size={18} /><span>{err}</span></div>}
          <div className="field">
            <span className="label" id="days-l">Days you see patients</span>
            <div className="days-grid" role="group" aria-labelledby="days-l">
              {DAYS.map((d) => (
                <label key={d} className="day-pill">
                  <input type="checkbox" checked={form.days.includes(d)} onChange={() => toggle(d)} />
                  <span>{d.slice(0, 3)}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="form-grid">
            <Field label="From" htmlFor="av-start"><input id="av-start" type="time" step="900" className="input" value={form.start} onChange={(e) => { setErr(""); setForm({ ...form, start: e.target.value }); }} /></Field>
            <Field label="Until" htmlFor="av-end"><input id="av-end" type="time" step="900" className="input" value={form.end} onChange={(e) => { setErr(""); setForm({ ...form, end: e.target.value }); }} /></Field>
          </div>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className={`btn btn-primary ${busy ? "is-loading" : ""}`} disabled={busy}>{busy && <span className="spinner" />} Save working hours</button>
          </div>
        </form>
      )}
    </section>
  );
}

function Leaves() {
  const toast = useToast();
  const { loading, error, data, reload } = useLoad(() => doctorsApi.myLeaves(), []);
  const [form, setForm] = useState({ from: "", to: "", reason: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);
  const min = todayInputValue();

  const add = async (e) => {
    e.preventDefault();
    if (!form.from || !form.to) return setErr("Choose both a start and an end date.");
    if (form.to < form.from) return setErr("The end date cannot be before the start date.");
    setBusy(true);
    setErr("");
    try {
      const res = await doctorsApi.addLeave({ fromDate: form.from, toDate: form.to, reason: form.reason.trim() });
      if (res.approvedInRange > 0) toast.info(`${res.message}`);
      else toast.success(res.message);
      setForm({ from: "", to: "", reason: "" });
      reload();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await doctorsApi.deleteLeave(del._id);
      toast.success("Leave removed. Patients can book those days again.");
      setDel(null);
      reload();
    } catch (e2) {
      toast.error(e2.message);
      setDel(null);
    } finally {
      setBusy(false);
    }
  };

  const leaves = data?.leaves || [];
  return (
    <section className="card card-pad">
      <div className="section-title">
        <h2>Leave (chutti)</h2>
      </div>
      <p className="muted" style={{ marginBottom: 16 }}>
        Your account stays active, but patients can't book you on these days. Pending requests inside the dates are rejected automatically; approved visits are kept so you can handle them yourself.
      </p>

      <form onSubmit={add} className="stack" style={{ gap: 14 }} noValidate>
        {err && <div className="alert alert-error" role="alert"><Icon name="alert-triangle" size={18} /><span>{err}</span></div>}
        <div className="form-grid">
          <Field label="From" htmlFor="lv-from"><input id="lv-from" type="date" className="input" min={min} value={form.from} onChange={(e) => { setErr(""); setForm({ ...form, from: e.target.value, to: form.to && form.to < e.target.value ? e.target.value : form.to }); }} /></Field>
          <Field label="To" htmlFor="lv-to"><input id="lv-to" type="date" className="input" min={form.from || min} value={form.to} onChange={(e) => { setErr(""); setForm({ ...form, to: e.target.value }); }} /></Field>
          <div className="span-2">
            <Field label="Reason (optional)" htmlFor="lv-reason"><input id="lv-reason" className="input" maxLength={200} placeholder="e.g. Family event, conference" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
          </div>
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className={`btn btn-primary ${busy ? "is-loading" : ""}`} disabled={busy}>{busy && <span className="spinner" />}<Icon name="coffee" size={16} /> Add leave</button>
        </div>
      </form>

      <hr className="divider" />
      <h3 style={{ marginBottom: 12 }}>Current and upcoming leave</h3>
      {loading ? (
        <SkeletonRows n={2} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : leaves.length === 0 ? (
        <EmptyState icon="coffee" title="No leave planned" text="Add dates above whenever you'll be away." />
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {leaves.map((l) => (
            <div key={l._id} className="leave-item">
              <span className="med-ic"><Icon name="coffee" size={17} /></span>
              <div className="grow">
                <div style={{ fontWeight: 800 }}>{formatDate(l.fromDate, { weekday: undefined })} &ndash; {formatDate(l.toDate, { weekday: undefined })}</div>
                {l.reason && <div className="muted" style={{ fontSize: 13.5 }}>{l.reason}</div>}
              </div>
              <button className="btn btn-rose-soft btn-sm" onClick={() => setDel(l)}><Icon name="trash" size={14} /> Remove</button>
            </div>
          ))}
        </div>
      )}

      {del && (
        <ConfirmDialog
          title="Remove this leave?"
          message={`Patients will be able to book you again from ${formatDate(del.fromDate, { weekday: undefined })} to ${formatDate(del.toDate, { weekday: undefined })}. Requests that were rejected because of it are not restored.`}
          confirmLabel="Remove leave"
          busy={busy}
          onConfirm={remove}
          onClose={() => setDel(null)}
        />
      )}
    </section>
  );
}

export default function DoctorSchedule() {
  useDocumentTitle("Schedule & Leave");
  return (
    <>
      <PageHeader title="Schedule & Leave" subtitle="Control when patients can book you." />
      <div className="stack" style={{ gap: 20 }}>
        <Availability />
        <Leaves />
      </div>
    </>
  );
}
