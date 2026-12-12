import { Link } from "react-router-dom";
import {
  ArrowRight,
  ClipboardCheck,
  ExternalLink,
  Navigation,
  PhoneCall,
  Wrench,
} from "lucide-react";

const phases = [
  {
    Icon: ClipboardCheck,
    phase: "Before",
    title: "Prepare & audit",
    text: "Check drainage, pack a 72-hour go-bag, save emergency contacts, and review your SafeScore.",
    to: "/safety-boost",
    cta: "Check readiness",
  },
  {
    Icon: Navigation,
    phase: "During",
    title: "Act safely & evacuate",
    text: "Follow live hazard-free routes on ResQMap and ask Rescue Buddy AI for immediate safety steps.",
    href: "/map.html",
    cta: "Open ResQMap",
  },
  {
    Icon: Wrench,
    phase: "After",
    title: "Inspect & recover",
    text: "Assess visible damage with AI photo checks, verify utilities before re-entering, and book pros.",
    href: "/rag-chat/index.html",
    cta: "Ask Rescue Buddy",
  },
];

const tips = [
  {
    img: "/images/flood1.jpg",
    priority: "High",
    chip: "Floods",
    title: "Flood safety measures",
    text: "Protect your home and family if water is rising.",
    items: [
      "Install barriers and sandbags around entry points",
      "Keep emergency supplies on higher floors",
      "Keep drains clear and functional",
      "Move valuables up and seal doors where possible",
      "Check whether insurance covers flood damage",
    ],
  },
  {
    img: "/images/heatwave1.jpg",
    priority: "Medium",
    chip: "Heatwaves",
    title: "Heatwave protection",
    text: "Keep people and rooms cool during extreme heat.",
    items: [
      "Use reflective films and insulation",
      "Run fans and cooling efficiently",
      "Create ventilated cool zones",
      "Avoid heat-generating appliances at peak hours",
      "Limit outdoor activity in the hottest part of the day",
    ],
  },
  {
    img: "/images/landslide1.jpg",
    priority: "High",
    chip: "Landslides",
    title: "Landslide preparedness",
    text: "Watch slopes and ground movement around the property.",
    items: [
      "Redirect water away from slopes",
      "Plant vegetation to stabilize soil",
      "Watch for cracks or tilting",
      "Follow local disaster alerts",
      "Avoid staying near steep or unstable ground",
    ],
  },
];

const contacts = [
  { href: "https://ndrf.gov.in", title: "NDRF", note: "National disaster response", num: "1078" },
  { href: "https://www.112.gov.in", title: "Emergency services", note: "Unified India helpline", num: "112" },
  {
    href: "https://www.mhada.gov.in/en/disaster-management/fire-brigade-station",
    title: "Fire & rescue",
    note: "Fire emergencies",
    num: "101",
  },
];

const ngos = [
  {
    href: "https://www.indianredcross.org/",
    img: "/images/redcross.jpg",
    title: "Indian Red Cross Society",
  },
  {
    href: "https://www.oxfamindia.org/",
    img: "/images/oxfam.jpg",
    title: "Oxfam India",
  },
  {
    href: "https://careifoundation.org/",
    img: "/images/care.jpg",
    title: "CARE India",
  },
  {
    href: "https://www.actionaidindia.org/",
    img: "/images/actionaid.jpg",
    title: "ActionAid India",
  },
  {
    href: "https://www.worldvision.in/",
    img: "/images/worldvision.jpg",
    title: "World Vision India",
  },
];

export default function Safety() {
  return (
    <>
      <section className="hero" style={{ paddingBlock: "64px" }}>
        <div className="container">
          <div className="hero-inner">
            <span className="eyebrow">SAFETYNET HUB</span>
            <h1>Before, during, and after a disaster</h1>
            <p>
              Practical precautions, emergency numbers, and trusted partners so
              you always know the next safe step.
            </p>
            <div className="stats">
              <div className="stat">
                <b>24/7</b>
                Emergency support
              </div>
              <div className="stat">
                <b>50+</b>
                Safety guidelines
              </div>
              <div className="stat">
                <b>100+</b>
                Partner organizations
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section alt" style={{ paddingBlock: "52px" }}>
        <div className="container">
          <div className="section-head">
            <span className="chip" style={{ marginBottom: 12 }}>
              3-Stage Playbook
            </span>
            <h2>Action plan for every stage</h2>
            <p>Jump straight to the tools built for each phase of an emergency.</p>
          </div>
          <div className="grid-3">
            {phases.map(({ Icon, phase, title, text, to, href, cta }) => (
              <article className="card" key={phase}>
                <div className="card-body" style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                  <div className="row-between" style={{ marginBottom: 10 }}>
                    <div className="feature-icon icon-box">
                      <Icon size={24} strokeWidth={1.9} />
                    </div>
                    <span className="chip">{phase}</span>
                  </div>
                  <h3>{title}</h3>
                  <p style={{ flex: 1, marginBottom: 16 }}>{text}</p>
                  {to ? (
                    <Link className="btn btn-primary" to={to}>
                      <span>{cta}</span>
                      <ArrowRight size={15} />
                    </Link>
                  ) : (
                    <a className="btn btn-primary" href={href}>
                      <span>{cta}</span>
                      <ArrowRight size={15} />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container split">
          <div>
            <span className="chip" style={{ marginBottom: 12 }}>
              Be ready
            </span>
            <h2 className="about-heading">
              Small steps today prevent big losses tomorrow
            </h2>
            <p className="about-copy">
              Save contacts, check supplies, and review your family plan. Stay
              updated with official national alerts:
            </p>
            <div className="safety-links-row">
              <a
                className="btn btn-ghost"
                href="https://sachet.ndma.gov.in/"
                target="_blank"
                rel="noreferrer"
              >
                <span>SACHET Portal</span>
                <ExternalLink size={14} />
              </a>
              <a
                className="btn btn-ghost"
                href="https://play.google.com/store/apps/details?id=com.cdotindia.capsachet"
                target="_blank"
                rel="noreferrer"
              >
                <span>SACHET App</span>
                <ExternalLink size={14} />
              </a>
              <a
                className="btn btn-ghost"
                href="https://www.ndrf.gov.in/"
                target="_blank"
                rel="noreferrer"
              >
                <span>NDRF</span>
                <ExternalLink size={14} />
              </a>
            </div>
          </div>
          <div className="about-media-frame">
            <img src="/images/preparedness.jpg" alt="Emergency preparedness kit and planning" />
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <div className="section-head">
            <span className="chip" style={{ marginBottom: 12 }}>
              Preparedness Guides
            </span>
            <h2>Home safety tips</h2>
            <p>Essential measures for climate-related disasters.</p>
          </div>
          <div className="grid-3">
            {tips.map((tip) => (
              <article className="card" key={tip.title}>
                <div className="media">
                  <img src={tip.img} alt={tip.title} />
                </div>
                <div className="card-body">
                  <div className="row-between" style={{ marginBottom: 6 }}>
                    <span className="chip">{tip.chip}</span>
                    <span className={`chip ${tip.priority === "High" ? "badge-high" : "badge-med"}`}>
                      {tip.priority}
                    </span>
                  </div>
                  <h3>{tip.title}</h3>
                  <p>{tip.text}</p>
                  <ul className="list">
                    {tip.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="chip" style={{ marginBottom: 12 }}>
              Quick Helplines
            </span>
            <h2>Emergency hub</h2>
            <p>Critical contacts during a disaster.</p>
          </div>
          <div className="alert">
            <div>
              <strong>Emergency alert</strong>
              <p>For life-threatening emergencies, call 112 immediately.</p>
            </div>
            <a className="btn btn-primary" href="tel:112" style={{ background: "#b91c1c" }}>
              <PhoneCall size={15} />
              <span>Dial 112 now</span>
            </a>
          </div>
          <div className="grid-3">
            {contacts.map((contact) => (
              <a
                className="card card-link-reset"
                href={contact.href}
                target="_blank"
                rel="noreferrer"
                key={contact.num}
              >
                <div className="card-body">
                  <div className="row-between">
                    <h3>{contact.title}</h3>
                    <PhoneCall size={18} color="#15803d" />
                  </div>
                  <p>{contact.note}</p>
                  <div className="callbox">
                    <b>{contact.num}</b>
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <div className="section-head">
            <span className="chip" style={{ marginBottom: 12 }}>
              Verified Relief Network
            </span>
            <h2>NGO partners</h2>
            <p>Trusted organizations working on relief and climate resilience.</p>
          </div>
          <div className="grid-3">
            {ngos.map((ngo) => (
              <a
                className="card card-link-reset"
                href={ngo.href}
                target="_blank"
                rel="noreferrer"
                key={ngo.title}
              >
                <div className="media">
                  <img src={ngo.img} alt={ngo.title} />
                </div>
                <div className="card-body">
                  <h3>{ngo.title}</h3>
                  <p>Pan India humanitarian support</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
