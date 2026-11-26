const { ageFromDob, isoDay } = require("./dateTime");

const esc = (v) =>
  String(v === undefined || v === null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const day = (d) => (d ? isoDay(new Date(d)) : "");

/**
 * Printable prescription (A4). Every value is HTML-escaped. The page has a Print button;
 * "Save as PDF" in the print dialog produces the PDF, so no PDF library is needed.
 * `record` is a populated medical record converted with toJSON().
 */
const renderPrescriptionHtml = (record, clinic = {}) => {
  const clinicName = clinic.name || process.env.CLINIC_NAME || "City Care Clinic";
  const clinicLine = [clinic.address || process.env.CLINIC_ADDRESS, clinic.phone || process.env.CLINIC_PHONE]
    .filter(Boolean)
    .join("  |  ");

  const p = record.patient || {};
  const d = record.doctor || {};
  const a = record.appointment || {};
  const doctorName = d.name || record.doctorName || "Doctor";
  const age = ageFromDob(p.dateOfBirth);

  const patientBits = [
    age !== null ? `${age} yrs` : "",
    p.gender ? p.gender.charAt(0).toUpperCase() + p.gender.slice(1) : "",
    p.bloodGroup ? `Blood group ${p.bloodGroup}` : "",
  ].filter(Boolean);

  const allergies = Array.isArray(p.allergies) ? p.allergies : [];
  const medicines = record.medicines || [];
  const tests = record.tests || [];

  const medRows = medicines.length
    ? medicines
        .map(
          (m, i) => `<tr>
        <td class="n">${i + 1}</td>
        <td><strong>${esc(m.name)}</strong>${m.instructions ? `<div class="sub">${esc(m.instructions)}</div>` : ""}</td>
        <td>${esc(m.dosage)}</td><td>${esc(m.frequency)}</td><td>${esc(m.duration)}</td></tr>`
        )
        .join("")
    : `<tr><td colspan="5" class="empty">No medicines prescribed.</td></tr>`;

  const testItems = tests
    .map(
      (t) =>
        `<li><strong>${esc(t.name)}</strong>${t.instructions ? ` &ndash; ${esc(t.instructions)}` : ""}${
          t.result ? `<div class="sub">Result: ${esc(t.result)}</div>` : ""
        }</li>`
    )
    .join("");

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Prescription - ${esc(p.name || "Patient")}</title>
<style>
  :root { --ink:#1b2430; --muted:#5b6675; --line:#d9dee5; --accent:#0f766e; --soft:#f3f7f7; }
  * { box-sizing: border-box; }
  body { margin:0; background:#eef1f4; color:var(--ink); font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; }
  .page { max-width:800px; margin:24px auto; background:#fff; padding:40px 44px; border-radius:6px; box-shadow:0 2px 14px rgba(0,0,0,.08); }
  header { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:3px solid var(--accent); padding-bottom:14px; }
  h1 { margin:0; font-size:22px; color:var(--accent); letter-spacing:.2px; }
  .clinic-line { color:var(--muted); font-size:12px; margin-top:2px; }
  .title { text-align:right; font-weight:600; font-size:13px; text-transform:uppercase; letter-spacing:1.5px; color:var(--muted); }
  .meta { display:grid; grid-template-columns:1fr 1fr; gap:10px 24px; margin:18px 0; padding:14px 16px; background:var(--soft); border-radius:6px; }
  .meta .k { color:var(--muted); font-size:11px; text-transform:uppercase; letter-spacing:.8px; }
  .meta .v { font-weight:600; }
  .alert { margin:0 0 14px; padding:8px 12px; border:1px solid #f1c27d; background:#fff7e8; border-radius:6px; font-size:13px; }
  h2 { font-size:12px; text-transform:uppercase; letter-spacing:1.2px; color:var(--muted); margin:22px 0 8px; }
  .rx { font-size:26px; font-weight:700; color:var(--accent); margin-right:6px; }
  table { width:100%; border-collapse:collapse; }
  th { text-align:left; font-size:11px; text-transform:uppercase; letter-spacing:.8px; color:var(--muted); border-bottom:2px solid var(--line); padding:6px 8px; }
  td { padding:9px 8px; border-bottom:1px solid var(--line); vertical-align:top; }
  td.n { width:28px; color:var(--muted); }
  .sub { color:var(--muted); font-size:12px; font-weight:400; margin-top:2px; }
  .empty { color:var(--muted); font-style:italic; }
  ul { margin:0; padding-left:18px; } li { margin:4px 0; }
  .notes { white-space:pre-wrap; }
  .follow { margin-top:18px; padding:10px 14px; border-left:4px solid var(--accent); background:var(--soft); }
  .sign { margin-top:56px; display:flex; justify-content:flex-end; }
  .sign div { width:220px; text-align:center; border-top:1px solid var(--ink); padding-top:6px; }
  footer { margin-top:28px; padding-top:10px; border-top:1px solid var(--line); color:var(--muted); font-size:11px; text-align:center; }
  .bar { max-width:800px; margin:16px auto 0; text-align:right; }
  button { font:inherit; background:var(--accent); color:#fff; border:0; border-radius:6px; padding:8px 16px; cursor:pointer; }
  @media print {
    body { background:#fff; } .page { box-shadow:none; margin:0; max-width:none; padding:0; border-radius:0; }
    .bar { display:none; } @page { size:A4; margin:16mm; }
  }
</style></head>
<body>
<div class="bar"><button type="button" onclick="window.print()">Print / Save as PDF</button></div>
<div class="page">
  <header>
    <div><h1>${esc(clinicName)}</h1>${clinicLine ? `<div class="clinic-line">${esc(clinicLine)}</div>` : ""}</div>
    <div class="title">Prescription</div>
  </header>

  <section class="meta">
    <div><div class="k">Patient</div><div class="v">${esc(p.name)}</div>${
      patientBits.length ? `<div class="sub">${esc(patientBits.join("  &middot;  ").replace(/&middot;/g, "·"))}</div>` : ""
    }</div>
    <div><div class="k">Doctor</div><div class="v">${esc(doctorName)}</div>${
      d.specialization ? `<div class="sub">${esc(d.specialization)}</div>` : ""
    }</div>
    <div><div class="k">Visit date</div><div class="v">${esc(day(a.appointmentDate) || day(record.createdAt))}${
      a.appointmentTime ? ` at ${esc(a.appointmentTime)}` : ""
    }</div></div>
    <div><div class="k">Reason for visit</div><div class="v">${esc(a.reason || "-")}</div></div>
  </section>

  ${allergies.length ? `<div class="alert"><strong>Known allergies:</strong> ${esc(allergies.join(", "))}</div>` : ""}

  ${record.diagnosis ? `<h2>Diagnosis</h2><div><strong>${esc(record.diagnosis)}</strong></div>` : ""}

  <h2><span class="rx">&#8478;</span>Medicines</h2>
  <table>
    <thead><tr><th>#</th><th>Medicine</th><th>Dose</th><th>How often</th><th>For how long</th></tr></thead>
    <tbody>${medRows}</tbody>
  </table>

  ${tests.length ? `<h2>Tests advised</h2><ul>${testItems}</ul>` : ""}
  ${record.notes ? `<h2>Doctor's notes</h2><div class="notes">${esc(record.notes)}</div>` : ""}
  ${record.followUpDate ? `<div class="follow"><strong>Follow-up:</strong> ${esc(day(record.followUpDate))}</div>` : ""}

  <div class="sign"><div>${esc(doctorName)}</div></div>
  <footer>Computer-generated prescription &middot; Issued ${esc(day(record.createdAt))} &middot; Not valid without the doctor's signature or stamp</footer>
</div>
</body></html>`;
};

module.exports = { renderPrescriptionHtml, esc };
