import { useEffect, useState } from "react";
import NotificationsBell from "./NotificationsBell";
import { Link, useLocation } from "react-router-dom";
import Icon from "../ui/Icon";
import { Logo, ThemeToggle } from "../ui";
import { useAuth } from "../../context/AuthContext";
import { clinic, roleHome } from "../../utils/format";

export function UtilityBar() {
  return (
    <div className="utility">
      <div className="container utility-in">
        <div className="u-group">
          <a href={`tel:${clinic.phone.replace(/\s/g, "")}`}>
            <Icon name="phone" size={14} /> {clinic.phone}
          </a>
          <span className="u-hours">
            <Icon name="clock" size={14} /> Mon-Fri: 8:00 AM - 6:00 PM
          </span>
        </div>
        <a className="u-emergency" href={`tel:${clinic.emergency}`}>
          <Icon name="alert-triangle" size={14} /> Emergency: <b>{clinic.emergency}</b>
        </a>
      </div>
    </div>
  );
}

const LINKS = [
  { href: "/#top", label: "Home" },
  { href: "/#services", label: "Services" },
  { href: "/#doctors", label: "Doctors" },
  { href: "/#about", label: "About" },
];

export function PublicNav() {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setOpen(false), [location.pathname, location.hash]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const onNav = (e, href) => {
    // On the landing page, scroll smoothly instead of reloading the route.
    if (location.pathname === "/") {
      e.preventDefault();
      const id = href.split("#")[1];
      if (id === "top") window.scrollTo({ top: 0, behavior: "smooth" });
      else document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      setOpen(false);
    }
  };

  return (
    <header className={`pnav ${scrolled ? "is-scrolled" : ""}`}>
      <div className="container pnav-in">
        <Logo to="/" />
        <nav className={`pnav-links ${open ? "is-open" : ""}`} aria-label="Primary">
          {LINKS.map((l) => (
            <a key={l.label} href={l.href} onClick={(e) => onNav(e, l.href)}>
              {l.label}
            </a>
          ))}
          <div className="pnav-mobile-cta">
            {user ? (
              <Link to={roleHome(user.role)} className="btn btn-outline btn-block">
                My dashboard
              </Link>
            ) : (
              <Link to="/login" className="btn btn-outline btn-block">
                Login
              </Link>
            )}
            <Link to="/book" className="btn btn-primary btn-block">
              Book Appointment
            </Link>
          </div>
        </nav>
        <div className="pnav-actions">
          <ThemeToggle />
          {user && user.role !== "admin" && <NotificationsBell />}
          {user ? (
            <Link to={roleHome(user.role)} className="btn btn-ghost pnav-hide">
              <Icon name="grid" size={17} /> Dashboard
            </Link>
          ) : (
            <Link to="/login" className="btn btn-ghost pnav-hide">
              Login
            </Link>
          )}
          <Link to="/book" className="btn btn-primary pnav-hide">
            Book Appointment
          </Link>
          <button className="btn btn-ghost btn-icon pnav-burger" onClick={() => setOpen((o) => !o)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
            <Icon name={open ? "x" : "menu"} size={22} />
          </button>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="pfoot">
      <div className="container pfoot-grid">
        <div>
          <Logo light />
          <p className="pfoot-about">Compassionate, modern care with online booking, clear communication and records you can trust.</p>
        </div>
        <div>
          <h4>Quick links</h4>
          <a href="/#services">Services</a>
          <a href="/#doctors">Our doctors</a>
          <Link to="/book">Book appointment</Link>
          <Link to="/login">Patient login</Link>
        </div>
        <div>
          <h4>Contact</h4>
          <span>
            <Icon name="phone" size={14} /> {clinic.phone}
          </span>
          <span>
            <Icon name="alert-triangle" size={14} /> Emergency: {clinic.emergency}
          </span>
          <span>
            <Icon name="clock" size={14} /> Mon-Fri: 8:00 AM - 6:00 PM
          </span>
        </div>
      </div>
      <div className="container pfoot-bar">
        <span>
          &copy; {new Date().getFullYear()} {clinic.name}. All rights reserved.
        </span>
        <span>For emergencies call {clinic.emergency} or visit your nearest emergency room.</span>
      </div>
    </footer>
  );
}
