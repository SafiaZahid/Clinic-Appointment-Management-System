import { useState } from "react";
import Icon from "../../components/ui/Icon";
import TagInput from "../../components/ui/TagInput";
import { Avatar, Field, PageHeader } from "../../components/ui";
import { authApi } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useDocumentTitle } from "../../utils/hooks";

const initial = (u) => ({
  name: u.name || "",
  phone: u.phone || "",
  bio: u.bio || "",
  qualifications: u.qualifications || [],
  languages: u.languages || [],
  fee: typeof u.consultationFee === "number" ? String(u.consultationFee) : "",
  profileImage: u.profileImage || "",
});

export default function DoctorProfile() {
  useDocumentTitle("My Profile");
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
    if (form.fee !== "" && (!/^\d+(\.\d+)?$/.test(form.fee) || Number(form.fee) > 1000000)) er.fee = "Enter a valid amount.";
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    try {
      const res = await authApi.updateMe({
        name: form.name.trim(),
        phone: form.phone.trim(),
        bio: form.bio.trim(),
        qualifications: form.qualifications,
        languages: form.languages,
        consultationFee: form.fee === "" ? "" : Number(form.fee),
        profileImage: form.profileImage.trim(),
      });
      setUser(res.user);
      setForm(initial(res.user));
      toast.success("Profile saved. Patients will see the update.");
    } catch (err) {
      setServerError(err.message);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="My Profile" subtitle="This is what patients see when they choose a doctor." />
      <div className="profile-grid">
        <aside className="card profile-side">
          <Avatar name={user.name} src={user.profileImage} size={92} />
          <h3>{user.name}</h3>
          <span className="doc-spec">{user.specialization}</span>
          <div className="row-wrap" style={{ justifyContent: "center", marginTop: 6 }}>
            <span className="chip"><Icon name="award" size={13} /> {user.experience ?? 0} yrs</span>
            {typeof user.consultationFee === "number" && <span className="chip">Rs {user.consultationFee.toLocaleString("en-PK")}</span>}
          </div>
          <p className="faint" style={{ fontSize: 12.5, marginTop: 8 }}>Specialization and experience are managed by the clinic admin.</p>
        </aside>

        <form className="card card-pad stack" style={{ gap: 18 }} onSubmit={save} noValidate>
          {serverError && <div className="alert alert-error" role="alert"><Icon name="alert-triangle" size={18} /><span>{serverError}</span></div>}
          <div className="form-grid">
            <Field label="Full name" htmlFor="d-name" error={errors.name}>
              <input id="d-name" className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={!!errors.name} />
            </Field>
            <Field label="Phone" htmlFor="d-phone">
              <input id="d-phone" className="input" type="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
            </Field>
            <Field label="Consultation fee (Rs)" htmlFor="d-fee" error={errors.fee}>
              <input id="d-fee" className="input" inputMode="decimal" placeholder="2500" value={form.fee} onChange={(e) => set({ fee: e.target.value })} aria-invalid={!!errors.fee} />
            </Field>
            <Field label="Email" htmlFor="d-email" hint="Email cannot be changed here.">
              <input id="d-email" className="input" value={user.email} disabled />
            </Field>
            <div className="span-2">
              <Field label="Photo URL (optional)" htmlFor="d-img" hint="A link to a profile picture. Initials are shown if empty.">
                <input id="d-img" className="input" type="url" placeholder="https://..." value={form.profileImage} onChange={(e) => set({ profileImage: e.target.value })} />
              </Field>
            </div>
            <div className="span-2">
              <Field label="About you" htmlFor="d-bio" hint={`${form.bio.length}/1000`}>
                <textarea id="d-bio" className="textarea" maxLength={1000} placeholder="A short introduction patients will read before booking." value={form.bio} onChange={(e) => set({ bio: e.target.value })} />
              </Field>
            </div>
            <div className="span-2">
              <Field label="Qualifications" htmlFor="d-qual" hint="e.g. MBBS, FCPS (Cardiology). Press Enter after each.">
                <TagInput id="d-qual" label="Qualifications" value={form.qualifications} onChange={(v) => set({ qualifications: v })} max={15} placeholder="Add a qualification" />
              </Field>
            </div>
            <div className="span-2">
              <Field label="Languages" htmlFor="d-lang">
                <TagInput id="d-lang" label="Languages" value={form.languages} onChange={(v) => set({ languages: v })} max={10} placeholder="Add a language" />
              </Field>
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className={`btn btn-primary ${busy ? "is-loading" : ""}`} disabled={busy}>{busy && <span className="spinner" />} Save profile</button>
          </div>
        </form>
      </div>
    </>
  );
}
