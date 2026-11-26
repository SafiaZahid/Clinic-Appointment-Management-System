import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import AuthShell from "./AuthShell";
import Icon from "../components/ui/Icon";
import { Field } from "../components/ui";
import { afterAuthPath } from "./Login";
import { useAuth } from "../context/AuthContext";
import { useBooking } from "../context/BookingContext";
import { useToast } from "../context/ToastContext";

const strength = (pw) => {
  let s = 0;
  if (pw.length >= 6) s++;
  if (pw.length >= 9 && /[A-Za-z]/.test(pw) && /\d/.test(pw)) s++;
  if (pw.length >= 11 && /[^A-Za-z0-9]/.test(pw)) s++;
  return s;
};

export default function Register() {
  const { user, register } = useAuth();
  const { reset } = useBooking();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;

  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  if (user && !busy) return <Navigate to={afterAuthPath(user.role, from)} replace />;

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
    setServerError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 2) er.name = "Please enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) er.email = "Enter a valid email address.";
    if (form.password.length < 6) er.password = "Use at least 6 characters.";
    if (form.confirm !== form.password) er.confirm = "Passwords do not match.";
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    setServerError("");
    try {
      if (from !== "/book" && from !== "/patient/book") reset();
      const u = await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      toast.success("Your account is ready. Welcome!");
      navigate(afterAuthPath(u.role, from), { replace: true });
    } catch (err) {
      if (err.status === 409) setErrors({ email: err.message });
      else setServerError(err.message);
      setBusy(false);
    }
  };

  const level = strength(form.password);

  return (
    <AuthShell headline={<>Your health journey, <em>made simple</em>.</>}>
      <h2>Create your account</h2>
      <p className="lead">Free patient registration. It only takes a minute.</p>

      {from === "/book" && (
        <div className="alert alert-info" style={{ marginBottom: 18 }}>
          <Icon name="info" size={18} />
          <span>Create an account to confirm your appointment. The details you entered are saved.</span>
        </div>
      )}
      {serverError && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 18 }}>
          <Icon name="alert-triangle" size={18} />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={submit} noValidate>
        <Field label="Full name" htmlFor="name" error={errors.name}>
          <div className="input-icon">
            <Icon name="user" size={18} />
            <input id="name" className="input" autoComplete="name" placeholder="Your full name" value={form.name} onChange={set("name")} aria-invalid={!!errors.name} autoFocus />
          </div>
        </Field>
        <Field label="Email address" htmlFor="email" error={errors.email}>
          <div className="input-icon">
            <Icon name="mail" size={18} />
            <input id="email" className="input" type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={set("email")} aria-invalid={!!errors.email} />
          </div>
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <div className="input-icon">
            <Icon name="lock" size={18} />
            <input id="password" className="input" type={show ? "text" : "password"} autoComplete="new-password" placeholder="At least 6 characters" value={form.password} onChange={set("password")} aria-invalid={!!errors.password} style={{ paddingRight: 48 }} />
            <button type="button" className="btn btn-ghost btn-icon btn-eye" style={{ "--h": "34px", width: 34 }} onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>
              <Icon name={show ? "eye-off" : "eye"} size={18} />
            </button>
          </div>
          {form.password && (
            <div className="pw-meter" aria-hidden="true">
              {[1, 2, 3].map((n) => (
                <i key={n} className={level >= n ? `on-${level}` : ""} />
              ))}
            </div>
          )}
        </Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm}>
          <div className="input-icon">
            <Icon name="lock" size={18} />
            <input id="confirm" className="input" type={show ? "text" : "password"} autoComplete="new-password" placeholder="Repeat your password" value={form.confirm} onChange={set("confirm")} aria-invalid={!!errors.confirm} />
          </div>
        </Field>
        <button className={`btn btn-primary btn-lg btn-block ${busy ? "is-loading" : ""}`} disabled={busy}>
          {busy ? <span className="spinner" /> : null}
          {busy ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="auth-switch">
        Already registered? <Link to="/login" state={{ from }}>Sign in</Link>
      </p>
    </AuthShell>
  );
}
