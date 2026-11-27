import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/ui/Icon";
import { Avatar } from "../components/ui";
import HeroArt from "../components/HeroArt";
import { Footer, PublicNav, UtilityBar } from "../components/layout/PublicChrome";
import { doctorsApi } from "../api/endpoints";
import { clinic } from "../utils/format";

const SERVICES = [
  { icon: "heart", title: "Cardiology", text: "Heart health, blood pressure, cholesterol and ECG checks with a dedicated cardiologist.", spec: "Cardiologist" },
  { icon: "droplet", title: "Dermatology", text: "Skin, hair and nail care for every age, from acne and allergies to long-term conditions.", spec: "Dermatologist" },
  { icon: "users", title: "Pediatrics", text: "Gentle care for babies, children and teens, including vaccinations and growth checks.", spec: "Pediatrician" },
  { icon: "activity", title: "Neurology", text: "Headaches, dizziness, epilepsy and nerve conditions assessed with care and clarity.", spec: "Neurologist" },
  { icon: "thermometer", title: "General Medicine", text: "Fever, infections, diabetes and everyday health concerns, all in one place.", spec: "" },
  { icon: "clipboard", title: "Check-ups & Follow-ups", text: "Routine screenings and follow-up visits, with every prescription saved in your account.", spec: "" },
];

const WHY = [
  { icon: "clock", title: "Pick a time that suits you", text: "See real open slots for each doctor and book in under two minutes." },
  { icon: "file-text", title: "Prescriptions in your pocket", text: "Diagnosis, medicines and tests are saved after every visit and printable anytime." },
  { icon: "bell", title: "Never miss a visit", text: "Instant updates when your doctor responds, plus reminders before you go." },
  { icon: "shield", title: "Private by design", text: "Only you and your own doctor can open your medical records." },
];

const STEPS = [
  { t: "Tell us what's wrong", d: "Share your symptoms and how long you've had them." },
  { t: "Choose your doctor & time", d: "Browse specialists and pick from open slots." },
  { t: "Get confirmed & get care", d: "Your doctor approves the request and you're all set." },
];

function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  });
}

const fee = (n) => (typeof n === "number" ? `Rs ${n.toLocaleString("en-PK")}` : null);

export default function Landing() {
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState({ loading: true, items: [], error: "" });
  useReveal();

  useEffect(() => {
    let alive = true;
    doctorsApi
      .list()
      .then((res) => alive && setDoctors({ loading: false, items: res.doctors.slice(0, 4), error: "" }))
      .catch((err) => alive && setDoctors({ loading: false, items: [], error: err.message }));
    return () => {
      alive = false;
    };
  }, []);

  const bookWith = (id) => navigate(`/book?doctor=${id}`);

  return (
    <div id="top">
      <UtilityBar />
      <PublicNav />

      <section className="hero">
        <div className="container hero-in">
          <div>
            <span className="trust-badge rise">
              <span className="dot">
                <Icon name="check" size={15} strokeWidth={3} />
              </span>
              Trusted by 100,000+ Patients
            </span>
            <h1 className="rise rise-1">
              Your Health Is
              <span className="grad">Our Top Priority</span>
            </h1>
            <p className="hero-sub rise rise-2">
              Find a trusted doctor, book a time that works for you and keep every prescription in one safe place. Quality care, without the waiting-room stress.
            </p>
            <div className="hero-cta rise rise-3">
              <Link to="/book" className="btn btn-primary btn-lg">
                Book Appointment <Icon name="arrow-right" size={18} />
              </Link>
              <a href={`tel:${clinic.emergency}`} className="btn btn-lg btn-emergency">
                <Icon name="phone" size={18} /> Emergency Line
              </a>
            </div>
            <div className="proof rise rise-4">
              <div className="proof-item">
                <div className="avatar-stack" aria-hidden="true">
                  {["Ahmed Khan", "Sara Malik", "Bilal Hussain", "Ayesha Noor"].map((n) => (
                    <Avatar key={n} name={n} size={40} />
                  ))}
                </div>
                <div>
                  <b>50+</b>
                  <small>Doctors Board Certified</small>
                </div>
              </div>
              <div className="proof-item">
                <div>
                  <b>4.9/5</b>
                  <div className="stars" aria-label="Rated 4.9 out of 5">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Icon key={i} name="star" size={15} style={{ fill: "currentColor" }} />
                    ))}
                  </div>
                </div>
                <small>Patient Rating</small>
              </div>
            </div>
          </div>

          <div className="hero-visual rise rise-2">
            <HeroArt />
            <div className="float-badge fb-1">
              <span className="fb-ic">
                <Icon name="activity" size={22} />
              </span>
              <div>
                <b>24/7</b>
                <small>Emergency Care</small>
              </div>
            </div>
            <div className="float-badge fb-2">
              <span className="fb-ic">
                <Icon name="award" size={22} />
              </span>
              <div>
                <b>25+</b>
                <small>Years Experience</small>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="services">
        <div className="container">
          <div className="sec-head reveal">
            <span className="eyebrow">Our departments</span>
            <h2>Specialist care for every member of the family</h2>
            <p>Choose a department to see its doctors and book your visit.</p>
          </div>
          <div className="svc-grid">
            {SERVICES.map((s, i) => (
              <Link
                key={s.title}
                to={s.spec ? `/book?specialization=${encodeURIComponent(s.spec)}` : "/book"}
                className="card card-hover svc reveal"
                style={{ transitionDelay: `${(i % 3) * 70}ms` }}
              >
                <span className="svc-ic">
                  <Icon name={s.icon} size={26} />
                </span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <span className="more">
                  Book a visit <Icon name="arrow-right" size={16} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt" id="doctors">
        <div className="container">
          <div className="sec-head reveal">
            <span className="eyebrow">Meet our doctors</span>
            <h2>Experienced, caring and board certified</h2>
            <p>Pick a doctor and we'll take you straight into booking.</p>
          </div>
          <figure className="doc-banner reveal">
            <img src="/doctors.jpg" alt="Our doctors and nurses" loading="lazy" />
            <figcaption>
              <b>Care you can trust</b>
              <span>Board-certified specialists, ready when you are.</span>
            </figcaption>
          </figure>
          {doctors.loading ? (
            <div className="doc-grid">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton" style={{ height: 300, borderRadius: 18 }} />
              ))}
            </div>
          ) : doctors.items.length === 0 ? (
            <p className="muted" style={{ textAlign: "center" }}>
              {doctors.error ? "Our doctor directory is unavailable right now. Please try again shortly." : "Our doctor directory will appear here soon."}
            </p>
          ) : (
            <div className="doc-grid">
              {doctors.items.map((d, i) => (
                <article key={d._id} className="card card-hover doc-card reveal" style={{ transitionDelay: `${i * 70}ms` }}>
                  <Avatar name={d.name} src={d.profileImage} size={84} />
                  <h3>{d.name}</h3>
                  <span className="doc-spec">{d.specialization}</span>
                  <div className="doc-meta">
                    <span className="chip">
                      <Icon name="award" size={14} /> {d.experience ?? 0} yrs
                    </span>
                    {fee(d.consultationFee) && <span className="chip">{fee(d.consultationFee)}</span>}
                  </div>
                  {d.bio && <p className="muted" style={{ fontSize: 13.5, marginBottom: 14 }}>{d.bio.length > 80 ? `${d.bio.slice(0, 80)}...` : d.bio}</p>}
                  <button className="btn btn-soft btn-block" onClick={() => bookWith(d._id)}>
                    Book with {d.name.replace(/^dr\.?\s+/i, "").split(" ")[0]}
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section" id="about">
        <div className="container">
          <div className="why-grid">
            <div className="reveal">
              <span className="eyebrow">Why {clinic.name}</span>
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px,3.6vw,42px)" }}>Healthcare that respects your time</h2>
              <p className="muted" style={{ marginTop: 12, fontSize: 16.5 }}>
                We built a calmer way to see a doctor: clear steps, honest availability and everything you need after the visit.
              </p>
              <div className="why-list">
                {WHY.map((w) => (
                  <div key={w.title} className="why-item">
                    <span className="w-ic">
                      <Icon name={w.icon} size={22} />
                    </span>
                    <div>
                      <h3>{w.title}</h3>
                      <p>{w.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="steps">
              {STEPS.map((s, i) => (
                <div key={s.t} className="card step-card reveal" style={{ transitionDelay: `${i * 90}ms` }}>
                  <span className="step-n">{i + 1}</span>
                  <div>
                    <h3>{s.t}</h3>
                    <p>{s.d}</p>
                  </div>
                </div>
              ))}
              <Link to="/book" className="btn btn-primary btn-lg reveal" style={{ justifySelf: "start" }}>
                Start booking <Icon name="arrow-right" size={18} />
              </Link>
            </div>
          </div>

          <figure className="team-banner reveal">
            <img src="/team.jpg" alt="Our team of doctors and nurses" loading="lazy" />
            <figcaption>
              <span className="eyebrow" style={{ color: "#a7f3d0" }}>Our team</span>
              <b>Experienced doctors, caring hands</b>
              <span>Board-certified specialists across every department, here when you need them.</span>
            </figcaption>
          </figure>

          <div className="stat-band reveal">
            <div>
              <b>100,000+</b>
              <span>Patients served</span>
            </div>
            <div>
              <b>50+</b>
              <span>Specialist doctors</span>
            </div>
            <div>
              <b>25+</b>
              <span>Years of care</span>
            </div>
            <div>
              <b>4.9/5</b>
              <span>Average rating</span>
            </div>
          </div>
        </div>
      </section>

      <section className="container reveal">
        <div className="cta-card">
          <div>
            <h2>Ready to see a doctor?</h2>
            <p>Create a free account and book your first appointment today.</p>
          </div>
          <div className="row-wrap">
            <Link to="/book" className="btn btn-lg" style={{ background: "#fff", color: "#0b5a63" }}>
              Book Appointment
            </Link>
            <Link to="/register" className="btn btn-lg btn-outline" style={{ color: "#fff", borderColor: "rgba(255,255,255,.5)" }}>
              Create account
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
