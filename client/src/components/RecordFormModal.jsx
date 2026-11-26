import { useState } from "react";
import Icon from "./ui/Icon";
import Modal from "./ui/Modal";
import { Field } from "./ui";
import { recordsApi } from "../api/endpoints";
import { todayInputValue } from "../utils/format";

const blankMed = () => ({ name: "", dosage: "", frequency: "", duration: "", instructions: "" });
const blankTest = () => ({ name: "", instructions: "", result: "" });

const fromRecord = (r) => ({
  diagnosis: r?.diagnosis || "",
  notes: r?.notes || "",
  medicines: r?.medicines?.length ? r.medicines.map((m) => ({ ...blankMed(), ...m })) : [],
  tests: r?.tests?.length ? r.tests.map((t) => ({ ...blankTest(), ...t })) : [],
  followUpDate: r?.followUpDate ? r.followUpDate.slice(0, 10) : "",
});

/** Doctor's consultation record + prescription form (create when `record` is absent, otherwise edit). */
export default function RecordFormModal({ appointment, record, onClose, onSaved }) {
  const [form, setForm] = useState(() => fromRecord(record));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(null);

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setServerError("");
  };
  const setItem = (key, i, patch) => set({ [key]: form[key].map((it, idx) => (idx === i ? { ...it, ...patch } : it)) });
  const removeItem = (key, i) => set({ [key]: form[key].filter((_, idx) => idx !== i) });

  const submit = async (e) => {
    e.preventDefault();
    const meds = form.medicines.filter((m) => Object.values(m).some((v) => String(v || "").trim()));
    const tests = form.tests.filter((t) => Object.values(t).some((v) => String(v || "").trim()));

    const er = {};
    if (meds.some((m) => !m.name.trim())) er.medicines = "Every medicine needs a name.";
    if (tests.some((t) => !t.name.trim())) er.tests = "Every test needs a name.";
    if (!form.diagnosis.trim() && !form.notes.trim() && !meds.length && !tests.length) er.general = "Add at least a diagnosis, notes, a medicine or a test.";
    setErrors(er);
    if (Object.keys(er).length) return;

    const clean = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== "_id").map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]));
    const body = {
      diagnosis: form.diagnosis.trim(),
      notes: form.notes.trim(),
      medicines: meds.map(clean),
      tests: tests.map(clean),
      followUpDate: form.followUpDate || "",
    };

    setBusy(true);
    try {
      const res = record ? await recordsApi.update(record._id, body) : await recordsApi.create({ ...body, appointment: appointment._id });
      onSaved(res.record);
      if (res.allergyWarnings?.length) setSaved({ warnings: res.allergyWarnings });
      else onClose();
    } catch (err) {
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (saved) {
    return (
      <Modal title="Record saved" size="sm" onClose={onClose} footer={<button className="btn btn-primary" onClick={onClose}>Done</button>}>
        <div className="alert alert-success" style={{ marginBottom: 12 }}><Icon name="check-circle" size={18} /><span>The record and prescription were saved.</span></div>
        <div className="alert alert-warn" role="alert">
          <Icon name="alert-triangle" size={18} />
          <div>
            <b>Please double-check:</b>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{saved.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
            <div style={{ marginTop: 6, fontSize: 13 }}>This is a simple name match and never replaces your clinical judgement. Edit the record if a change is needed.</div>
          </div>
        </div>
      </Modal>
    );
  }

  const patient = appointment.patient;
  return (
    <Modal
      title={record ? "Edit consultation record" : "Write consultation record"}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className={`btn btn-primary ${busy ? "is-loading" : ""}`} form="record-form" disabled={busy}>
            {busy && <span className="spinner" />} {record ? "Save changes" : "Save record"}
          </button>
        </>
      }
    >
      <form id="record-form" onSubmit={submit} noValidate className="stack" style={{ gap: 18 }}>
        <div className="muted">For <b>{patient?.name}</b></div>
        {patient?.allergies?.length > 0 && (
          <div className="alert alert-warn"><Icon name="alert-triangle" size={18} /><span><b>Known allergies:</b> {patient.allergies.join(", ")}</span></div>
        )}
        {(errors.general || serverError) && (
          <div className="alert alert-error" role="alert"><Icon name="alert-triangle" size={18} /><span>{errors.general || serverError}</span></div>
        )}

        <Field label="Diagnosis" htmlFor="r-diag">
          <input id="r-diag" className="input" maxLength={500} placeholder="e.g. Mild hypertension" value={form.diagnosis} onChange={(e) => set({ diagnosis: e.target.value })} />
        </Field>

        <div className="field">
          <div className="row between">
            <span className="label">Medicines</span>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => set({ medicines: [...form.medicines, blankMed()] })}>
              <Icon name="plus" size={14} /> Add medicine
            </button>
          </div>
          {form.medicines.length === 0 && <span className="hint">No medicines added.</span>}
          {form.medicines.map((m, i) => (
            <div key={i} className="rx-item">
              <div className="repeat-row">
                <input className="input" aria-label="Medicine name" placeholder="Medicine name" value={m.name} onChange={(e) => setItem("medicines", i, { name: e.target.value })} />
                <input className="input" aria-label="Dose" placeholder="Dose (500 mg)" value={m.dosage} onChange={(e) => setItem("medicines", i, { dosage: e.target.value })} />
                <input className="input" aria-label="How often" placeholder="How often" value={m.frequency} onChange={(e) => setItem("medicines", i, { frequency: e.target.value })} />
                <input className="input" aria-label="For how long" placeholder="Duration" value={m.duration} onChange={(e) => setItem("medicines", i, { duration: e.target.value })} />
                <button type="button" className="btn btn-rose-soft btn-icon" onClick={() => removeItem("medicines", i)} aria-label="Remove medicine"><Icon name="trash" size={16} /></button>
              </div>
              <input className="input" aria-label="Instructions" placeholder="Instructions (e.g. after meals)" value={m.instructions} onChange={(e) => setItem("medicines", i, { instructions: e.target.value })} />
            </div>
          ))}
          {errors.medicines && <span className="error-text" role="alert">{errors.medicines}</span>}
        </div>

        <div className="field">
          <div className="row between">
            <span className="label">Tests advised</span>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => set({ tests: [...form.tests, blankTest()] })}>
              <Icon name="plus" size={14} /> Add test
            </button>
          </div>
          {form.tests.length === 0 && <span className="hint">No tests added.</span>}
          {form.tests.map((t, i) => (
            <div key={i} className="repeat-row tests">
              <input className="input" aria-label="Test name" placeholder="Test (e.g. CBC)" value={t.name} onChange={(e) => setItem("tests", i, { name: e.target.value })} />
              <input className="input" aria-label="Test instructions" placeholder="Instructions (fasting 8 hrs)" value={t.instructions} onChange={(e) => setItem("tests", i, { instructions: e.target.value })} />
              <input className="input" aria-label="Test result" placeholder="Result (optional)" value={t.result} onChange={(e) => setItem("tests", i, { result: e.target.value })} />
              <button type="button" className="btn btn-rose-soft btn-icon" onClick={() => removeItem("tests", i)} aria-label="Remove test"><Icon name="trash" size={16} /></button>
            </div>
          ))}
          {errors.tests && <span className="error-text" role="alert">{errors.tests}</span>}
        </div>

        <Field label="Doctor's notes" htmlFor="r-notes">
          <textarea id="r-notes" className="textarea" maxLength={3000} placeholder="Findings, advice, lifestyle recommendations..." value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        </Field>

        <Field label="Follow-up date (optional)" htmlFor="r-follow">
          <input id="r-follow" type="date" className="input" style={{ maxWidth: 220 }} min={todayInputValue()} value={form.followUpDate} onChange={(e) => set({ followUpDate: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}
