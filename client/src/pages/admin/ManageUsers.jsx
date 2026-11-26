import { useState } from "react";
import Icon from "../../components/ui/Icon";
import Modal, { ConfirmDialog } from "../../components/ui/Modal";
import { ActiveBadge, Avatar, EmptyState, ErrorState, Field, PageHeader, SearchBox, SkeletonRows, Tabs } from "../../components/ui";
import { adminApi } from "../../api/endpoints";
import { useToast } from "../../context/ToastContext";
import { useDebounced, useDocumentTitle, useLoad } from "../../utils/hooks";
import { cap } from "../../utils/format";

const EMPTY = { name: "", email: "", password: "", specialization: "", experience: "" };

function AddDoctorModal({ onClose, onAdded }) {
  const toast = useToast();
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value });
    setServerError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = "Enter the doctor's name.";
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) er.email = "Enter a valid email.";
    if (f.password.length < 6) er.password = "At least 6 characters.";
    if (!f.specialization.trim()) er.specialization = "Required.";
    if (f.experience === "" || !/^\d+$/.test(f.experience) || Number(f.experience) > 70) er.experience = "Whole years, 0 to 70.";
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await adminApi.addDoctor({ name: f.name.trim(), email: f.email.trim(), password: f.password, specialization: f.specialization.trim(), experience: Number(f.experience) });
      toast.success(`${f.name.trim()} was added. They can log in now.`);
      onAdded();
      onClose();
    } catch (err) {
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Add a doctor"
      onClose={busy ? () => {} : onClose}
      dismissable={!busy}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="add-doctor" className={`btn btn-primary ${busy ? "is-loading" : ""}`} disabled={busy}>{busy && <span className="spinner" />} Create doctor</button>
        </>
      }
    >
      <form id="add-doctor" onSubmit={submit} noValidate className="stack" style={{ gap: 14 }}>
        {serverError && <div className="alert alert-error" role="alert"><Icon name="alert-triangle" size={18} /><span>{serverError}</span></div>}
        <Field label="Full name" htmlFor="ad-name" error={errors.name}><input id="ad-name" className="input" placeholder="Dr. Ahmed" value={f.name} onChange={set("name")} aria-invalid={!!errors.name} /></Field>
        <Field label="Email" htmlFor="ad-email" error={errors.email}><input id="ad-email" type="email" className="input" placeholder="ahmed@clinic.com" value={f.email} onChange={set("email")} aria-invalid={!!errors.email} /></Field>
        <Field label="Temporary password" htmlFor="ad-pw" error={errors.password} hint="Share this with the doctor so they can log in."><input id="ad-pw" type="text" autoComplete="off" className="input" value={f.password} onChange={set("password")} aria-invalid={!!errors.password} /></Field>
        <div className="form-grid">
          <Field label="Specialization" htmlFor="ad-spec" error={errors.specialization}><input id="ad-spec" className="input" placeholder="Cardiologist" value={f.specialization} onChange={set("specialization")} aria-invalid={!!errors.specialization} /></Field>
          <Field label="Experience (years)" htmlFor="ad-exp" error={errors.experience}><input id="ad-exp" inputMode="numeric" className="input" placeholder="5" value={f.experience} onChange={set("experience")} aria-invalid={!!errors.experience} /></Field>
        </div>
      </form>
    </Modal>
  );
}

export default function ManageUsers() {
  useDocumentTitle("Manage Users");
  const toast = useToast();
  const [role, setRole] = useState("doctor");
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 350);
  const { loading, error, data, reload } = useLoad(() => adminApi.users({ role, search: dq }), [role, dq]);
  const [adding, setAdding] = useState(false);
  const [toggle, setToggle] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const users = data?.users || [];

  const doToggle = async () => {
    setBusy(true);
    try {
      const res = await adminApi.setUserStatus(toggle._id, !toggle.isActive);
      toast.success(res.message || (toggle.isActive ? "Account deactivated." : "Account activated."));
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
      setToggle(null);
    }
  };

  const doDelete = async () => {
    setBusy(true);
    try {
      const res = await adminApi.deleteUser(del._id);
      toast.success(res.message || "Account deleted.");
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
      setDel(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Manage Users"
        subtitle="Add doctors, control access and remove accounts."
        actions={<button className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="user-plus" size={17} /> Add doctor</button>}
      />
      <div className="toolbar">
        <Tabs label="User type" value={role} onChange={setRole} items={[{ value: "doctor", label: "Doctors" }, { value: "patient", label: "Patients" }, { value: "admin", label: "Admins" }]} />
        <SearchBox value={q} onChange={setQ} placeholder="Search name or email" />
      </div>

      {loading && !data ? (
        <SkeletonRows n={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : users.length === 0 ? (
        <div className="card">
          <EmptyState icon="users" title={q ? "No users match your search" : `No ${role}s yet`} text={role === "doctor" && !q ? "Add your first doctor to let patients book appointments." : "Try a different search."} action={role === "doctor" && !q ? <button className="btn btn-primary btn-sm" onClick={() => setAdding(true)}>Add doctor</button> : null} />
        </div>
      ) : (
        <div className="card table-wrap" style={{ opacity: loading ? 0.6 : 1, transition: "opacity .2s" }}>
          <table className="table">
            <thead>
              <tr><th>User</th>{role === "doctor" && <th>Specialization</th>}<th>Status</th><th className="right">Actions</th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td data-label="User">
                    <div className="row" style={{ gap: 10 }}>
                      <Avatar name={u.name} src={u.profileImage} size={36} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700 }}>{u.name}</div>
                        <div className="faint" style={{ fontSize: 12.5, overflowWrap: "anywhere" }}>{u.email}</div>
                      </div>
                    </div>
                  </td>
                  {role === "doctor" && (
                    <td data-label="Specialization">{u.specialization}<div className="faint" style={{ fontSize: 12.5 }}>{u.experience ?? 0} yrs experience</div></td>
                  )}
                  <td data-label="Status"><ActiveBadge active={u.isActive} /></td>
                  <td data-label="Actions" className="right">
                    {u.role === "admin" ? (
                      <span className="faint">{cap(u.role)}</span>
                    ) : (
                      <div className="row-wrap" style={{ justifyContent: "flex-end", gap: 8 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => setToggle(u)}>{u.isActive ? "Deactivate" : "Activate"}</button>
                        <button className="btn btn-rose-soft btn-sm" aria-label={`Delete ${u.name}`} onClick={() => setDel(u)}><Icon name="trash" size={14} /> Delete</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adding && <AddDoctorModal onClose={() => setAdding(false)} onAdded={() => { setRole("doctor"); setQ(""); reload(); }} />}

      {toggle && (
        <ConfirmDialog
          tone={toggle.isActive ? "danger" : "primary"}
          title={toggle.isActive ? `Deactivate ${toggle.name}?` : `Activate ${toggle.name}?`}
          message={
            toggle.isActive
              ? toggle.role === "doctor"
                ? "They won't be able to log in or receive new bookings, and their pending requests will be rejected automatically."
                : "They won't be able to log in until you activate the account again."
              : "They'll be able to log in again."
          }
          confirmLabel={toggle.isActive ? "Deactivate" : "Activate"}
          busy={busy}
          onConfirm={doToggle}
          onClose={() => setToggle(null)}
        />
      )}

      {del && (
        <ConfirmDialog
          title={`Delete ${del.name}?`}
          message={del.role === "doctor" ? "This permanently removes the doctor and their pending appointments. This cannot be undone." : "This permanently removes the patient's account. This cannot be undone."}
          confirmLabel="Delete account"
          busy={busy}
          onConfirm={doDelete}
          onClose={() => setDel(null)}
        />
      )}
    </>
  );
}
