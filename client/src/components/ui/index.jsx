import { Link } from "react-router-dom";
import Icon from "./Icon";
import { initials, statusLabel } from "../../utils/format";
import { useTheme } from "../../context/ThemeContext";

export const Spinner = ({ size = 22 }) => <span className="spinner" style={{ width: size, height: size }} role="status" aria-label="Loading" />;

export const PageLoader = () => (
  <div className="page-loader">
    <Spinner size={34} />
  </div>
);

export const Skeleton = ({ w = "100%", h = 16, r }) => <div className="skeleton" style={{ width: w, height: h, borderRadius: r }} />;

export const SkeletonCards = ({ n = 4, h = 110 }) => (
  <div className="stat-grid">
    {Array.from({ length: n }).map((_, i) => (
      <div key={i} className="skeleton" style={{ height: h, borderRadius: 18 }} />
    ))}
  </div>
);

export const SkeletonRows = ({ n = 5 }) => (
  <div className="stack" style={{ gap: 10 }}>
    {Array.from({ length: n }).map((_, i) => (
      <div key={i} className="skeleton" style={{ height: 64, borderRadius: 14 }} />
    ))}
  </div>
);

export function Avatar({ name, src, size = 44 }) {
  return (
    <span className="avatar" style={{ "--s": `${size}px` }} aria-hidden="true">
      {src ? <img src={src} alt="" onError={(e) => (e.currentTarget.style.display = "none")} /> : initials(name)}
    </span>
  );
}

export const StatusBadge = ({ status }) => <span className={`badge badge-${status}`}>{statusLabel(status)}</span>;

export const ActiveBadge = ({ active }) => (
  <span className={`badge ${active ? "badge-active" : "badge-inactive"}`}>{active ? "Active" : "Deactivated"}</span>
);

export function EmptyState({ icon = "calendar", title, text, action }) {
  return (
    <div className="empty">
      <span className="empty-ic">
        <Icon name={icon} size={28} />
      </span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="empty">
      <span className="empty-ic" style={{ background: "var(--rose-soft)", color: "var(--rose)" }}>
        <Icon name="alert-triangle" size={28} />
      </span>
      <h3>Something went wrong</h3>
      <p>{message}</p>
      {onRetry && (
        <button className="btn btn-outline btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Tabs({ items, value, onChange, label = "Filter" }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map((it) => (
        <button
          key={it.value}
          role="tab"
          aria-selected={value === it.value}
          className={`tab ${value === it.value ? "is-active" : ""}`}
          onClick={() => onChange(it.value)}
        >
          {it.label}
          {it.count !== undefined && <span className="count">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function StatCard({ icon, label, value, tone = "teal", hint, delay = 0 }) {
  return (
    <div className="stat rise" style={{ animationDelay: `${delay * 0.06}s` }}>
      <span className={`stat-ic tone-${tone}`}>
        <Icon name={icon} size={22} />
      </span>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
        {hint && <div className="stat-hint">{hint}</div>}
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="row-wrap">{actions}</div>}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search...", label }) {
  return (
    <div className="input-icon search-box">
      <Icon name="search" size={18} />
      <input
        className="input"
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label || placeholder}
      />
    </div>
  );
}

export function Logo({ to, light = false, size = 38 }) {
  const mark = (
    <span className="logo-mark" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size * 0.58} height={size * 0.58} fill="#fff" aria-hidden="true">
        <path d="M9.5 3h5v6.5H21v5h-6.5V21h-5v-6.5H3v-5h6.5z" />
      </svg>
    </span>
  );
  const text = (
    <span className={`logo-text ${light ? "is-light" : ""}`}>
      City Care<small>Clinic</small>
    </span>
  );
  return to ? (
    <Link to={to} className="logo" aria-label="City Care Clinic home">
      {mark}
      {text}
    </Link>
  ) : (
    <span className="logo">
      {mark}
      {text}
    </span>
  );
}

export function ThemeToggle({ className = "" }) {
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      className={`btn btn-ghost btn-icon theme-toggle ${className}`}
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      <Icon name={dark ? "sun" : "moon"} size={19} />
    </button>
  );
}

export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div className="field">
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <span className="error-text" role="alert">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}
