import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  Droplets,
  ExternalLink,
  Flame,
  Package,
  Star,
  Zap,
} from "lucide-react";

const categories = {
  plumbing: {
    title: "Plumbing",
    Icon: Droplets,
    packages: ["Leak fix — ₹1,500", "Blocked drain — ₹1,200"],
    total: "₹1,785",
    providers: [
      {
        name: "QuickFlow Plumbing",
        rating: "4.8",
        detail: "Same-day drainage & backflow service · 6-month warranty",
        links: [
          { label: "Find on Justdial", href: "https://www.justdial.com/search?type=plumbers" },
          { label: "Find on IndiaMART", href: "https://www.indiamart.com/search.mp?ss=plumber" },
        ],
      },
      {
        name: "DrainPro Services",
        rating: "4.6",
        detail: "Leak fix, gutter clearing & installation · Verified staff",
        links: [
          { label: "Find on Justdial", href: "https://www.justdial.com/search?type=plumbers" },
          { label: "Find on Sulekha", href: "https://www.sulekha.com/plumbers" },
        ],
      },
    ],
  },
  electrical: {
    title: "Electrical",
    Icon: Zap,
    packages: ["Safety audit — ₹2,500"],
    total: "₹2,975",
    providers: [
      {
        name: "WireSafe Auditors",
        rating: "4.9",
        detail: "Full electrical safety audit & MCB check · Detailed report",
        links: [
          { label: "Find on Justdial", href: "https://www.justdial.com/search?type=electricians" },
          { label: "Find on IndiaMART", href: "https://www.indiamart.com/search.mp?ss=electrician" },
        ],
      },
      {
        name: "VoltCare Electric",
        rating: "4.7",
        detail: "Wiring repairs, earthing & RCCB installation · Quick response",
        links: [
          { label: "Find on Justdial", href: "https://www.justdial.com/search?type=electricians" },
          { label: "Find on Sulekha", href: "https://www.sulekha.com/electricians" },
        ],
      },
    ],
  },
  fire: {
    title: "Fire safety",
    Icon: Flame,
    packages: ["Extinguisher install — ₹2,000"],
    total: "₹2,380",
    providers: [
      {
        name: "FlameGuard Systems",
        rating: "4.8",
        detail: "ABC fire extinguishers · Smoke alarms · Home training",
        links: [
          { label: "Find on Justdial", href: "https://www.justdial.com/search?type=fire%20extinguisher%20dealers" },
          { label: "Find on IndiaMART", href: "https://www.indiamart.com/search.mp?ss=fire+extinguisher" },
        ],
      },
      {
        name: "SafeFire Tech",
        rating: "4.7",
        detail: "Certified installation & annual maintenance contract",
        links: [
          { label: "Find on Justdial", href: "https://www.justdial.com/search?type=fire%20extinguisher%20dealers" },
          { label: "Find on Sulekha", href: "https://www.sulekha.com/fire-extinguisher-dealers" },
        ],
      },
    ],
  },
  structural: {
    title: "Structural",
    Icon: Building2,
    packages: ["Foundation & walls — ₹3,000"],
    total: "₹3,570",
    providers: [
      {
        name: "StructSure Engineers",
        rating: "4.9",
        detail: "Foundation & load-bearing wall audits · Inspection report",
        links: [
          { label: "Find on Justdial", href: "https://www.justdial.com/search?type=structural%20engineers" },
          { label: "Find on IndiaMART", href: "https://www.indiamart.com/search.mp?ss=structural+engineer" },
        ],
      },
      {
        name: "BuildCheck Labs",
        rating: "4.7",
        detail: "Seepage, roof waterproofing & crack analysis",
        links: [
          { label: "Find on Justdial", href: "https://www.justdial.com/search?type=structural%20engineers" },
          { label: "Find on Sulekha", href: "https://www.sulekha.com/structural-engineers" },
        ],
      },
    ],
  },
  kits: {
    title: "Emergency kits",
    Icon: Package,
    packages: ["Family of 4 — ₹3,499"],
    total: "₹3,989",
    providers: [
      {
        name: "ReadyHome Supplies",
        rating: "4.8",
        detail: "72-hour family emergency kits · School & office packs",
        links: [
          { label: "Find on Justdial", href: "https://www.justdial.com/search?type=emergency%20kit" },
          { label: "Find on IndiaMART", href: "https://www.indiamart.com/search.mp?ss=emergency+kit" },
        ],
      },
      {
        name: "PrepBox India",
        rating: "4.7",
        detail: "Customizable flood & medical preparedness kits",
        links: [
          { label: "Find on Justdial", href: "https://www.justdial.com/search?type=emergency%20kit" },
          { label: "Find on Sulekha", href: "https://www.sulekha.com/emergency-kits-dealers" },
        ],
      },
    ],
  },
};

export default function Providers() {
  const [params, setParams] = useSearchParams();
  const category = params.get("category") || "plumbing";
  const data = categories[category] || categories.plumbing;
  const CategoryIcon = data.Icon;
  const [payOpen, setPayOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState("");
  const [bookingConfirmed, setBookingConfirmed] = useState(false);
  const keys = useMemo(() => Object.keys(categories), []);

  function openPaymentModal(providerName) {
    setSelectedProvider(providerName);
    setBookingConfirmed(false);
    setPayOpen(true);
  }

  return (
    <section className="section">
      <div className="container">
        <div className="row-between" style={{ flexWrap: "wrap" }}>
          <div>
            <span className="chip" style={{ marginBottom: 8 }}>Verified Indian Directories</span>
            <h2 style={{ color: "var(--green-900)" }}>Find &amp; book service providers</h2>
            <p className="muted">
              Book real local professionals directly on Justdial, IndiaMART, or Sulekha, or preview an estimate below.
            </p>
          </div>
          <Link className="btn btn-ghost" to="/safety-boost">
            <ArrowLeft size={15} />
            <span>Back to SafeScore</span>
          </Link>
        </div>

        <div className="nav-actions" style={{ margin: "20px 0 24px", flexWrap: "wrap" }}>
          {keys.map((key) => {
            const TabIcon = categories[key].Icon;
            return (
              <button
                key={key}
                className={`btn ${category === key ? "btn-primary" : "btn-ghost"}`}
                type="button"
                onClick={() => setParams({ category: key })}
              >
                <TabIcon size={15} />
                <span>{categories[key].title}</span>
              </button>
            );
          })}
        </div>

        <h3 style={{ marginBottom: 14, display: "flex", alignItems: "center", gap: 8, color: "var(--green-900)" }}>
          <CategoryIcon size={20} color="#15803d" />
          <span>{data.title} providers</span>
        </h3>
        <div className="grid-2">
          {data.providers.map((provider) => (
            <article className="card" key={provider.name}>
              <div className="card-body">
                <div className="row-between">
                  <h3 style={{ margin: 0 }}>{provider.name}</h3>
                  <span className="chip" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <Star size={12} fill="currentColor" /> {provider.rating}
                  </span>
                </div>
                <p style={{ marginTop: 8 }}>{provider.detail}</p>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
                  {provider.links.map((ext) => (
                    <a
                      key={ext.label}
                      className="btn btn-ghost"
                      href={ext.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: 13, padding: "8px 12px" }}
                    >
                      <span>{ext.label}</span>
                      <ExternalLink size={13} />
                    </a>
                  ))}
                </div>

                <button
                  className="btn btn-primary"
                  type="button"
                  style={{ marginTop: 14, width: "100%" }}
                  onClick={() => openPaymentModal(provider.name)}
                >
                  Preview Estimate &amp; Pay
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      {payOpen ? (
        <div className="modal-backdrop" onClick={() => setPayOpen(false)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <h2>
              {data.title} · {selectedProvider}
            </h2>
            {!bookingConfirmed ? (
              <>
                <label>Package</label>
                <select>
                  {data.packages.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
                <label>Payment method</label>
                <select>
                  <option>UPI</option>
                  <option>Card</option>
                  <option>Netbanking</option>
                </select>
                <div className="callbox">
                  <div className="row-between">
                    <span>Estimated total</span>
                    <b>{data.total}</b>
                  </div>
                  <p className="muted">Demo estimate preview. Use Justdial / IndiaMART / Sulekha links above for live booking.</p>
                </div>
                <div className="actions">
                  <button className="btn btn-primary" type="button" onClick={() => setBookingConfirmed(true)}>
                    Confirm Demo Booking
                  </button>
                  <button className="btn btn-ghost" type="button" onClick={() => setPayOpen(false)}>
                    Cancel
                  </button>
                </div>
              </>
            ) : (
              <div>
                <div className="callbox" style={{ textAlign: "center" }}>
                  <b>Booking Request Saved (Demo)</b>
                  <p className="muted" style={{ marginTop: 6 }}>
                    For real-time scheduling and quotes, connect directly on Justdial, IndiaMART, or Sulekha.
                  </p>
                </div>
                <div className="actions" style={{ justifyContent: "flex-end" }}>
                  <button className="btn btn-primary" type="button" onClick={() => setPayOpen(false)}>
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
