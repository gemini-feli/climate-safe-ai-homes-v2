import { Link } from "react-router-dom";
import {
  BotMessageSquare,
  Building2,
  LayoutDashboard,
  LineChart,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const technologies = [
  {
    Icon: Sparkles,
    tag: "RAG + Vision AI",
    title: "AI-powered recommendations",
    text: "Guidance tailored to floods, heatwaves, fire, and structural hazards before, during, and after an event.",
  },
  {
    Icon: ShieldCheck,
    tag: "ResQMap Routing",
    title: "Climate protection systems",
    text: "Dynamic evacuation routing, road-block detours, and practical steps for drainage, exits, and emergency kits.",
  },
  {
    Icon: LineChart,
    tag: "SafeScore Boost",
    title: "Safety analytics",
    text: "Track readiness scores, run home disaster-readiness checks, and identify upgrades before emergencies strike.",
  },
  {
    Icon: Building2,
    tag: "Resilient Living",
    title: "Resilient architecture",
    text: "Practical home materials and structural designs built to withstand heavy rainfall, heat stress, and seismic risks.",
  },
];

export default function About() {
  return (
    <>
      <section className="section alt" style={{ paddingBlock: "56px" }}>
        <div className="container">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <span className="chip" style={{ marginBottom: 14 }}>
              About ClimaNest
            </span>
            <h2>AI disaster guidance for safer homes and campuses</h2>
            <p style={{ fontSize: 17 }}>
              ClimaNest helps people understand what to do before a disaster, how
              to stay safe during one, and how to recover afterwards — combining
              live telemetry, evacuation routing, and calm AI guidance.
            </p>
            <div className="nav-actions" style={{ marginTop: 22, flexWrap: "wrap" }}>
              <Link className="btn btn-primary" to="/dashboard">
                <LayoutDashboard size={16} />
                <span>Open Live Dashboard</span>
              </Link>
              <a className="btn btn-ghost" href="/rag-chat/index.html">
                <BotMessageSquare size={16} />
                <span>Try Rescue Buddy AI</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container split">
          <div>
            <span className="chip" style={{ marginBottom: 12 }}>
              Our mission
            </span>
            <h2 className="about-heading">
              Designing homes and communities ready for a changing climate
            </h2>
            <p className="about-copy">
              At ClimaNest, we want safety advice to be calm, visual, and
              immediately actionable. From flood-free evacuation paths on ResQMap
              to step-by-step home readiness checks, our goal is to protect
              families and reduce long-term climate risk without adding panic.
            </p>
            <div className="about-highlights">
              <div className="item">
                <strong>Before</strong>
                <p className="muted">Home readiness quiz &amp; weather alerts</p>
              </div>
              <div className="item">
                <strong>During</strong>
                <p className="muted">Live ResQMap routing &amp; AI guidance</p>
              </div>
              <div className="item">
                <strong>After</strong>
                <p className="muted">Photo hazard checks &amp; verified services</p>
              </div>
            </div>
          </div>
          <div className="about-media-frame">
            <img src="/images/build.jpg" alt="Building safer climate-resilient homes" />
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <div className="section-head">
            <span className="chip" style={{ marginBottom: 12 }}>
              How it works
            </span>
            <h2>Our technologies</h2>
            <p>
              Four core pillars working together across your dashboard, AI
              companion, and evacuation map.
            </p>
          </div>
          <div className="grid-2">
            {technologies.map(({ Icon, tag, title, text }) => (
              <article className="card" key={title}>
                <div className="card-body">
                  <div className="row-between" style={{ marginBottom: 12 }}>
                    <div className="feature-icon icon-box">
                      <Icon size={26} strokeWidth={1.9} />
                    </div>
                    <span className="chip">{tag}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
