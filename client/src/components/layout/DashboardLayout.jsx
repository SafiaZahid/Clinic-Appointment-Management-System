import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import Icon from "../ui/Icon";
import { Avatar, Logo, ThemeToggle } from "../ui";
import NotificationsBell from "./NotificationsBell";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { cap } from "../../utils/format";

const NAV = {
  patient: [
    { to: "/patient", label: "Dashboard", icon: "grid", end: true },
    { to: "/patient/book", label: "Book Appointment", icon: "plus" },
    { to: "/patient/appointments", label: "My Appointments", icon: "calendar" },
    { to: "/patient/records", label: "Medical Records", icon: "file-text" },
    { to: "/patient/profile", label: "Health Profile", icon: "heart" },
  ],
  doctor: [
    { to: "/doctor", label: "Dashboard", icon: "grid", end: true },
    { to: "/doctor/appointments", label: "Appointment Requests", icon: "clipboard" },
    { to: "/doctor/schedule", label: "Schedule & Leave", icon: "coffee" },
    { to: "/doctor/profile", label: "My Profile", icon: "user" },
  ],
  admin: [
    { to: "/admin", label: "Dashboard", icon: "grid", end: true },
    { to: "/admin/users", label: "Manage Users", icon: "users" },
    { to: "/admin/appointments", label: "All Appointments", icon: "calendar" },
  ],
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  const firstName = user.name.replace(/^dr\.?\s+/i, "").split(" ")[0];
  const showBell = user.role !== "admin";

  const doLogout = () => {
    logout();
    toast.success("You have been signed out.");
    navigate("/", { replace: true });
  };

  return (
    <div className="shell">
      {open && <div className="side-scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? "is-open" : ""}`} aria-label="Main navigation">
        <div className="side-top">
          <Logo to="/" light />
          <button className="btn btn-ghost btn-icon side-close" onClick={() => setOpen(false)} aria-label="Close menu">
            <Icon name="x" size={20} />
          </button>
        </div>
        <div className="side-role">{cap(user.role)} portal</div>
        <nav className="side-nav">
          {NAV[user.role].map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `side-link ${isActive ? "active" : ""}`}>
              <Icon name={item.icon} size={19} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <div className="side-user">
            <Avatar name={user.name} src={user.profileImage} size={40} />
            <div style={{ minWidth: 0 }}>
              <div className="nm">{user.name}</div>
              <div className="rl">{user.role}</div>
            </div>
          </div>
          <button className="btn side-logout" onClick={doLogout}>
            <Icon name="log-out" size={18} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="btn btn-ghost btn-icon menu-btn" onClick={() => setOpen(true)} aria-label="Open menu">
            <Icon name="menu" size={22} />
          </button>
          <div className="greet grow">
            Welcome back, <b>{firstName}</b>
          </div>
          <ThemeToggle />
          {showBell && <NotificationsBell />}
        </header>
        <main className="content page-enter" key={location.pathname}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
