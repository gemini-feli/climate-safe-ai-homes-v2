import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BotMessageSquare,
  Home,
  LayoutDashboard,
  ShieldCheck,
} from "lucide-react";

const features = [
  {
    Icon: BotMessageSquare,
    badge: "Before",
    title: "Prepare with AI",
    text: "Get location-aware precautions, supplies, and home-safety steps before a disaster hits.",
  },
  {
    Icon: ShieldCheck,
    badge: "During",
    title: "Stay protected",
    text: "Follow clear, calm guidance for evacuation, shelter, and family safety while an event is unfolding.",
  },
  {
    Icon: Activity,
    badge: "After",
    title: "Recover smarter",
    text: "Track recovery actions, trusted contacts, and next steps once the immediate danger has passed.",
  },
  {
    Icon: Home,
    badge: "Always",
    title: "Climate-safe living",
    text: "See materials, drainage, and design choices that help homes withstand rain, wind, and heat.",
  },
];

export default function LandingPage() {
  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <span className="eyebrow">BEFORE · DURING · AFTER</span>
          <h1>AI guidance that helps you stay ready for every disaster stage.</h1>
          <p>
            ClimaNest turns alerts into action. Know what to do before a disaster,
            stay safer during it, and recover with a clear plan afterwards.
          </p>
          <div className="hero-actions" style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link className="btn btn-primary" to="/safety">
              <span>View safety guidance</span>
              <ArrowRight size={16} />
            </Link>
            <Link className="btn btn-ghost" to="/dashboard">
              <LayoutDashboard size={16} />
              <span>Open live dashboard</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container split">
          <div>
            <span className="chip">Our mission</span>
            <h2 className="about-heading" style={{ marginTop: 14 }}>
              Innovating climate-resilient homes and disaster awareness
            </h2>
            <p className="about-copy">
              We use AI to help people prepare their surroundings, protect their
              families, and rebuild with confidence. The platform is designed to
              feel calm, clear, and trustworthy — white and green, like a living
              safety net.
            </p>
          </div>
          <div className="about-media-frame">
            <img src="/images/about2.png" alt="Climate resilient home" />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="chip">What ClimaNest offers</span>
            <h2>Support for every moment of a disaster</h2>
            <p>
              Explore tools made to keep homes, campuses, and communities safer.
            </p>
          </div>
          <div className="grid-2">
            {features.map(({ Icon, badge, title, text }) => (
              <article className="card" key={title}>
                <div className="card-body">
                  <div className="row-between" style={{ marginBottom: 12 }}>
                    <div className="feature-icon icon-box">
                      <Icon size={26} strokeWidth={1.9} />
                    </div>
                    <span className="chip">{badge}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container split">
          <div className="about-media-frame">
            <img src="/images/sustain.png" alt="Sustainable living" />
          </div>
          <div>
            <span className="chip">A greener tomorrow</span>
            <h2 className="about-heading" style={{ marginTop: 14 }}>
              Building tomorrow’s sustainable communities
            </h2>
            <p className="about-copy">
              ClimaNest helps people reduce risk without adding panic. Use the
              AI chat for personalized advice, the map for local hazards, and
              SafeScore to improve your home over time.
            </p>
            <Link className="btn btn-primary" to="/about" style={{ marginTop: 20 }}>
              <span>Learn about us</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <section className="cta">
        <h2>Ready to prepare your home and community?</h2>
        <p>
          Create a free account to save your profile, report issues, and follow
          a disaster-ready plan.
        </p>
        <Link className="btn" to="/signup">
          <span>Get started free</span>
          <ArrowRight size={16} />
        </Link>
      </section>
    </>
  );
}
