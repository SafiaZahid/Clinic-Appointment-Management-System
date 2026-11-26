import { Link } from "react-router-dom";
import Icon from "../components/ui/Icon";
import { Logo, ThemeToggle } from "../components/ui";
import { clinic } from "../utils/format";

const POINTS = [
  { icon: "clock", text: "Book a doctor in under two minutes" },
  { icon: "file-text", text: "Prescriptions and visit history, always with you" },
  { icon: "bell", text: "Gentle reminders so you never miss a visit" },
  { icon: "shield", text: "Your health records stay private and secure" },
];

export default function AuthShell({ headline, children }) {
  return (
    <div className="auth">
      <section className="auth-art" aria-hidden="false">
        <span className="ring r1" />
        <span className="ring r2" />
        <Logo to="/" light size={42} />
        <div className="auth-copy">
          <h1>{headline}</h1>
          <p>One calm place to find the right doctor, book a time that suits you and keep every prescription and report together.</p>
          <ul className="auth-points">
            {POINTS.map((p) => (
              <li key={p.text}>
                <span className="pt-ic">
                  <Icon name={p.icon} size={19} />
                </span>
                {p.text}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <svg className="auth-ecg" viewBox="0 0 420 70" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M0 40h90l14-28 18 54 16-40 12 14h60l14-30 18 56 16-42 12 16h80" />
          </svg>
          <p className="auth-foot">
            {clinic.name} &middot; Emergency line {clinic.emergency}
          </p>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-top">
          <Link to="/" className="btn btn-ghost btn-sm">
            <Icon name="arrow-left" size={16} /> Home
          </Link>
          <ThemeToggle />
        </div>
        <div className="auth-card">{children}</div>
      </section>
    </div>
  );
}
