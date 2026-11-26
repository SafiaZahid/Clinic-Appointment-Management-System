import { useState } from "react";
import Icon from "./ui/Icon";

/** Hero visual: a calm, product-style composition (no cartoon figures). Pure markup + CSS. */
const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

export default function HeroArt() {
  // Drop a real photo at client/public/hero.jpg (portrait, ~4:5) and it is used automatically.
  const [photo, setPhoto] = useState(true);
  return (
    <div className="hero-art" role="img" aria-label="Preview of booking an appointment with a doctor">
      {photo && (
        <div className="ha-photo">
          <img src="/hero.jpg" alt="A doctor welcoming a patient" onError={() => setPhoto(false)} loading="eager" />
        </div>
      )}
      <div className="ha-panel" hidden={photo}>
        <svg className="ha-ecg" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 40 H120 L138 40 L152 12 L170 68 L186 40 H400" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="ha-orb ha-orb-1" />
        <span className="ha-orb ha-orb-2" />

        <div className="ha-card ha-doctor">
          <span className="ha-avatar">AK</span>
          <div className="ha-meta">
            <b>Dr. Ahmed Khan</b>
            <small>Cardiologist &middot; 5 yrs</small>
          </div>
          <span className="ha-live"><i /> Available</span>
        </div>

        <div className="ha-card ha-book">
          <div className="ha-book-head">
            <span>Choose a day</span>
            <b>Nov 2026</b>
          </div>
          <div className="ha-days">
            {DAYS.map((d, i) => (
              <span key={i} className={i === 3 ? "on" : ""}>
                <small>{d}</small>
                {26 + i > 30 ? 26 + i - 30 : 26 + i}
              </span>
            ))}
          </div>
          <div className="ha-slots">
            <span>9:00 AM</span>
            <span className="on">10:30 AM</span>
            <span>11:00 AM</span>
          </div>
          <div className="ha-confirm"><Icon name="check" size={15} strokeWidth={3} /> Request appointment</div>
        </div>
      </div>
    </div>
  );
}
