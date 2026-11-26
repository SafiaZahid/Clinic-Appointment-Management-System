import { useState } from "react";
import Icon from "../../components/ui/Icon";
import TagInput from "../../components/ui/TagInput";
import { Avatar, Field, PageHeader } from "../../components/ui";
import { authApi } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useDocumentTitle } from "../../utils/hooks";
import { todayInputValue } from "../../utils/format";

const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const initial = (u) => ({
  name: u.name || "",
  phone: u.phone || "",
  dateOfBirth: u.dateOfBirth ? u.dateOfBirth.slice(0, 10) : "",
  gender: u.gender || "",
  bloodGroup: u.bloodGroup || "",
  allergies: u.allergies || [],
  chronicConditions: u.chronicConditions || [],
  ecName: u.emergencyContact?.name || "",
  ecPhone: u.emergencyContact?.phone || "",
});

export default function PatientProfile() {
  useDocumentTitle("Health Profile");
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(() => initial(user));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setServerError("");
  };

  const save = async (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 2) er.name = "Please enter your name.";
    if ((form.ecName.trim() && !form.ecPhone.trim()) || (!form.ecName.trim() && form.ecPhone.trim())) er.ec = "Add both a name and a phone number, or leave both empty.";
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    try {
      const res = await authApi.updateMe({
        name: form.name.trim(),
        phone: form.phone.trim(),
        dateOfBirth: form.dateOfBirth,
        gender: form.gender,
        bloodGroup: form.bloodGroup,
        allergies: form.allergies,
        chronicConditions: form.chronicConditions,
        emergencyContact: form.ecName.trim() ? { name: form.ecName.trim(), phone: form.ecPhone.trim() } : "",
      });
      setUser(res.user);
      setForm(initial(res.user));
      toast.success("Profile saved.");
    } catch (err) {
      setServerError(err.message);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Health Profile" subtitle="Your doctors see these details so they can treat you safely." />
      <div className="profile-grid">
        <aside className="card profile-side">
          <Avatar name={user.name} src={user.profileImage} size={92} />
          <h3>{user.name}</h3>
          <span className="muted" style={{ overflowWrap: "anywhere" }}>{user.email}</span>
          <div className="row-wrap" style={{ justifyContent: "center", marginTop: 6 }}>
            {user.age != null && <span className="chip">{user.age} years</span>}
            {user.bloodGroup && <span className="chip"><Icon name="droplet" size={13} /> {user.bloodGroup}</span>}
          </div>
          {user.allergies?.length > 0 && <span className="chip chip-warn"><Icon name="alert-triangle" size={13} /> {user.allergies.length} allerg{user.allergies.length > 1 ? "ies" : "y"}</span>}
        </aside>

        <form className="card card-pad stack" style={{ gap: 18 }} onSubmit={save} noValidate>
          {serverError && <div className="alert alert-error" role="alert"><Icon name="alert-triangle" size={18} /><span>{serverError}</span></div>}
          <div className="form-grid">
            <Field label="Full name" htmlFor="p-name" error={errors.name}>
              <input id="p-name" className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={!!errors.name} />
            </Field>
            <Field label="Phone" htmlFor="p-phone">
              <input id="p-phone" className="input" type="tel" placeholder="0300-1234567" value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
            </Field>
            <Field label="Date of birth" htmlFor="p-dob">
              <input id="p-dob" className="input" type="date" max={todayInputValue()} value={form.dateOfBirth} onChange={(e) => set({ dateOfBirth: e.target.value })} />
            </Field>
            <Field label="Gender" htmlFor="p-gender">
              <select id="p-gender" className="select" value={form.gender} onChange={(e) => set({ gender: e.target.value })}>
                <option value="">Not specified</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Blood group" htmlFor="p-blood">
              <select id="p-blood" className="select" value={form.bloodGroup} onChange={(e) => set({ bloodGroup: e.target.value })}>
                <option value="">Not specified</option>
                {BLOOD.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </Field>
            <Field label="Email" htmlFor="p-email" hint="Email cannot be changed here.">
              <input id="p-email" className="input" value={user.email} disabled />
            </Field>
            <div className="span-2">
              <Field label="Allergies" htmlFor="p-allergies" hint="e.g. Penicillin. Press Enter after each one.">
                <TagInput id="p-allergies" label="Allergies" value={form.allergies} onChange={(v) => set({ allergies: v })} placeholder="Add an allergy" />
              </Field>
            </div>
            <div className="span-2">
              <Field label="Chronic conditions" htmlFor="p-cond" hint="e.g. Hypertension, Diabetes.">
                <TagInput id="p-cond" label="Chronic conditions" value={form.chronicConditions} onChange={(v) => set({ chronicConditions: v })} placeholder="Add a condition" />
              </Field>
            </div>
            <Field label="Emergency contact name" htmlFor="p-ecn" error={errors.ec}>
              <input id="p-ecn" className="input" value={form.ecName} onChange={(e) => set({ ecName: e.target.value })} />
            </Field>
            <Field label="Emergency contact phone" htmlFor="p-ecp">
              <input id="p-ecp" className="input" type="tel" value={form.ecPhone} onChange={(e) => set({ ecPhone: e.target.value })} />
            </Field>
          </div>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className={`btn btn-primary ${busy ? "is-loading" : ""}`} disabled={busy}>
              {busy && <span className="spinner" />} Save profile
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
