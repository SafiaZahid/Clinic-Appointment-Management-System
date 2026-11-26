import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import AuthShell from "./AuthShell";
import Icon from "../components/ui/Icon";
import { Field } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useBooking } from "../context/BookingContext";
import { useToast } from "../context/ToastContext";
import { roleHome } from "../utils/format";

/** Where to go after signing in: back to the booking flow for patients, otherwise their dashboard. */
export const afterAuthPath = (role, from) => {
  if (role === "patient") {
    if (from === "/book" || from === "/patient/book") return "/patient/book";
    if (from && from.startsWith("/patient")) return from;
  }
  if (from && from.startsWith(roleHome(role)) && role !== "patient") return from;
  return roleHome(role);
};

/** One-click demo accounts for judges. Needs the server to run with SEED_SAMPLE_DATA=true.
 *  Hide with VITE_DEMO_LOGINS=false in client/.env. */
const SHOW_DEMO = import.meta.env.VITE_DEMO_LOGINS !== "false";
const DEMO = [
  { role: "Admin", icon: "shield", email: "admin@clinic.com", password: "Admin@12345" },
  { role: "Doctor", icon: "activity", email: "dr.ahmed@clinic.com", password: "Password@123" },
  { role: "Patient", icon: "user", email: "ali@example.com", password: "Password@123" },
];

export default function Login() {
  const { user, login } = useAuth();
  const { reset } = useBooking();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;

  const [form, setForm] = useState({ email: "", password: "" });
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

  const doLogin = async (email, password) => {
    setBusy(true);
    setServerError("");
    // Only keep a half-filled booking when we came here from the booking flow.
    if (from !== "/book" && from !== "/patient/book") reset();
    try {
      const u = await login(email, password);
      toast.success(`Welcome back, ${u.name.replace(/^dr\.?\s+/i, "").split(" ")[0]}!`);
      if ((from === "/book" || from === "/patient/book") && u.role !== "patient") {
        toast.info("Only patient accounts can book appointments.");
      }
      navigate(afterAuthPath(u.role, from), { replace: true });
    } catch (err) {
      setServerError(err.message);
      setBusy(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) er.email = "Enter a valid email address.";
    if (!form.password) er.password = "Enter your password.";
    setErrors(er);
    if (Object.keys(er).length) return;
    doLogin(form.email.trim(), form.password);
  };

  const demo = (d) => {
    setForm({ email: d.email, password: d.password });
    setErrors({});
    doLogin(d.email, d.password);
  };

  return (
    <AuthShell headline={<>Welcome back to <em>better care</em>.</>}>
      <h2>Sign in</h2>
      <p className="lead">Access your appointments, records and prescriptions.</p>

      {from === "/book" && (
        <div className="alert alert-info" style={{ marginBottom: 18 }}>
          <Icon name="info" size={18} />
          <span>Sign in to confirm your appointment. The details you entered are saved.</span>
        </div>
      )}
      {serverError && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 18 }}>
          <Icon name="alert-triangle" size={18} />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={submit} noValidate>
        <Field label="Email address" htmlFor="email" error={errors.email}>
          <div className="input-icon">
            <Icon name="mail" size={18} />
            <input id="email" className="input" type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={set("email")} aria-invalid={!!errors.email} autoFocus />
          </div>
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <div className="input-icon">
            <Icon name="lock" size={18} />
            <input id="password" className="input" type={show ? "text" : "password"} autoComplete="current-password" placeholder="Your password" value={form.password} onChange={set("password")} aria-invalid={!!errors.password} style={{ paddingRight: 48 }} />
            <button type="button" className="btn btn-ghost btn-icon btn-eye" style={{ "--h": "34px", width: 34 }} onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>
              <Icon name={show ? "eye-off" : "eye"} size={18} />
            </button>
          </div>
        </Field>
        <button className={`btn btn-primary btn-lg btn-block ${busy ? "is-loading" : ""}`} disabled={busy}>
          {busy ? <span className="spinner" /> : null}
          {busy ? "Signing in..." : "Sign in"}
        </button>
      </form>

      {SHOW_DEMO && (
        <div className="demo-box">
          <span className="demo-label">Demo access for judges</span>
          <div className="demo-row">
            {DEMO.map((d) => (
              <button key={d.role} type="button" className="demo-btn" onClick={() => demo(d)} disabled={busy} title={`Sign in as ${d.role}`}>
                <Icon name={d.icon} size={16} /> {d.role}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="auth-switch">
        New here? <Link to="/register" state={{ from }}>Create a patient account</Link>
      </p>
    </AuthShell>
  );
}
