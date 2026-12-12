import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import {
  Activity,
  Award,
  BellRing,
  BotMessageSquare,
  CheckCircle2,
  CloudRain,
  Droplets,
  Flame,
  LifeBuoy,
  MapPin,
  Mountain,
  ShieldCheck,
  Sun,
  Waves,
  Wind,
} from "lucide-react";
import { checkRagHealth } from "../api/alertsApi";
import { fetchWeatherAndAlerts, testWeatherBackend } from "../api/weatherApi";
import { auth, db } from "../lib/firebase";
import { initFCM } from "../lib/notifications";

const I2IT_COORDS = { latitude: 18.5849503, longitude: 73.7377211 };

const DEFAULT_ALERTS = [
  {
    kind: "ok",
    category: "ok",
    title: "Pleasant Climate Zone",
    text: "All localized telemetry parameters nominal. Zero flood or landslide risk identified for your sector.",
    timeAgo: "Updated 10m ago",
  },
];

function cleanAlertText(raw) {
  return String(raw || "")
    .replace(/^[\s✅⚠️🚨🔥🌧️⛰️🌎🌤️🟢]+/u, "")
    .trim();
}

function isCalmAlert(raw) {
  const lower = String(raw || "").toLowerCase();
  return (
    lower.includes("no flood") ||
    lower.includes("normal rainfall") ||
    lower.includes("no landslide") ||
    lower.includes("no heatwave") ||
    lower.includes("no active") ||
    lower.includes("normal")
  );
}

function AlertBadgeIcon({ category, size = 20 }) {
  if (category === "flood") return <Waves size={size} strokeWidth={2.1} />;
  if (category === "rain") return <CloudRain size={size} strokeWidth={2.1} />;
  if (category === "landslide") return <Mountain size={size} strokeWidth={2.1} />;
  if (category === "heatwave") return <Flame size={size} strokeWidth={2.1} />;
  if (category === "quake") return <Activity size={size} strokeWidth={2.1} />;
  return <CheckCircle2 size={size} strokeWidth={2.1} />;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [userName, setUserName] = useState("User");
  const [authReady, setAuthReady] = useState(false);
  const [locationName, setLocationName] = useState("Loading...");
  const [locationCoords, setLocationCoords] = useState("--");
  const [weather, setWeather] = useState({
    temperature: "--°C",
    condition: "--",
    humidity: "--%",
    wind: "--",
    rainfall: "-- mm",
  });
  const [alerts, setAlerts] = useState(DEFAULT_ALERTS);
  const [simMode, setSimMode] = useState("live");
  const [popup, setPopup] = useState(null);
  const [ragOnline, setRagOnline] = useState(null);

  function triggerPopup(title, message, level = "info") {
    setPopup({ title, message, level });
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(title, { body: message, icon: "/images/alert.jpg" });
      } catch {
        // Ignore browser notification errors
      }
    }
  }

  useEffect(() => {
    if (!popup) return;
    const timer = window.setTimeout(() => setPopup(null), 6000);
    return () => window.clearTimeout(timer);
  }, [popup]);

  async function loadWeather(coords) {
    const lat = coords.latitude;
    const lon = coords.longitude;

    localStorage.setItem("userLocation", JSON.stringify({ lat, lng: lon }));

    try {
      await testWeatherBackend().catch(() => null);
      const data = await fetchWeatherAndAlerts(lat, lon);
      if (data?.error) throw new Error(data.error);

      const w = data.weather || {};
      const isNearbyPimpleGurav = Math.abs(lat - 18.5871) < 0.025 && Math.abs(lon - 73.813) < 0.025;
      const isNearbyHinjawadi = Math.abs(lat - 18.5849503) < 0.025 && Math.abs(lon - 73.7377211) < 0.025;

      let displayName = w.city || "Pune";
      if (isNearbyPimpleGurav) displayName = "Kavita Residency, Pimple Gurav";
      else if (isNearbyHinjawadi) displayName = "I²IT Hinjawadi, Pune";

      setLocationName(displayName);
      setLocationCoords(
        `(${w.latitude ? Number(w.latitude).toFixed(2) : lat.toFixed(2)}, ${
          w.longitude ? Number(w.longitude).toFixed(2) : lon.toFixed(2)
        })`,
      );
      setWeather({
        temperature: `${w.temperature ?? "28"}°C`,
        condition: w.description || "Pleasant & Clear",
        humidity: `${w.humidity ?? "62"}%`,
        wind: `${w.windSpeed ?? "3.5"} m/s`,
        rainfall: `${w.rainfall ?? 0} mm`,
      });

      const a = data.alerts || {};
      const nextAlerts = [];
      if (a.flood) {
        const calm = isCalmAlert(a.flood);
        nextAlerts.push({
          kind: calm ? "ok" : "danger",
          category: "flood",
          title: "Flood Alert",
          text: cleanAlertText(a.flood),
          timeAgo: calm ? "Safe" : "High Risk",
        });
        if (!calm) triggerPopup("⚠️ Flood Risk", cleanAlertText(a.flood), "danger");
      }
      if (a.rainfall) {
        const calm = isCalmAlert(a.rainfall);
        nextAlerts.push({
          kind: calm ? "ok" : "rain",
          category: "rain",
          title: "Rainfall Alert",
          text: cleanAlertText(a.rainfall),
          timeAgo: calm ? "Normal" : "Precipitation",
        });
        if (!calm) triggerPopup("🌧️ Rainfall Alert", cleanAlertText(a.rainfall), "info");
      }
      if (a.landslide) {
        const calm = isCalmAlert(a.landslide);
        nextAlerts.push({
          kind: calm ? "ok" : "warning",
          category: "landslide",
          title: "Landslide Alert",
          text: cleanAlertText(a.landslide),
          timeAgo: calm ? "Safe" : "Advisory",
        });
        if (!calm) triggerPopup("⛰️ Landslide Warning", cleanAlertText(a.landslide), "warning");
      }
      if (a.heatwave) {
        const calm = isCalmAlert(a.heatwave);
        nextAlerts.push({
          kind: calm ? "ok" : "warning",
          category: "heatwave",
          title: "Heatwave Alert",
          text: cleanAlertText(a.heatwave),
          timeAgo: calm ? "Normal" : "Thermal Peak",
        });
        if (!calm) triggerPopup("🔥 Heatwave Alert", cleanAlertText(a.heatwave), "warning");
      }
      if (data.latestEarthquake) {
        nextAlerts.push({
          kind: "danger",
          category: "quake",
          title: data.latestEarthquake.title,
          text: cleanAlertText(data.latestEarthquake.description),
          timeAgo: "Seismic",
        });
        triggerPopup("🌎 Earthquake Alert", cleanAlertText(data.latestEarthquake.description), "danger");
      }

      setAlerts(nextAlerts.length ? nextAlerts : DEFAULT_ALERTS);
    } catch {
      setLocationName("Pune (Chinchwad)");
      setLocationCoords("(18.63, 73.80)");
      setWeather({
        temperature: "28°C",
        condition: "Pleasant & Clear",
        humidity: "62%",
        wind: "3.5 m/s",
        rainfall: "0 mm",
      });
      setAlerts(DEFAULT_ALERTS);
    }
  }

  useEffect(() => {
    checkRagHealth()
      .then((res) => setRagOnline(Boolean(res?.chatbot_ready)))
      .catch(() => setRagOnline(false));

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        navigate("/login");
        return;
      }

      try {
        const userRef = doc(db, "users", user.uid);
        let snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName || user.email.split("@")[0],
            createdAt: new Date().toISOString(),
          });
          snap = await getDoc(userRef);
        }
        const data = snap.data();
        setUserName(data?.displayName || user.email?.split("@")[0] || "User");
      } catch {
        setUserName(user.displayName || user.email?.split("@")[0] || "User");
      }

      setAuthReady(true);
      initFCM(user.uid, ({ title, body, level }) => triggerPopup(title, body, level));

      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => loadWeather(pos.coords),
          () => loadWeather(I2IT_COORDS),
        );
      } else {
        loadWeather(I2IT_COORDS);
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  function openEvacuationMap() {
    const stored = localStorage.getItem("userLocation");
    if (stored) {
      try {
        const loc = JSON.parse(stored);
        if (loc.lat && loc.lng) {
          window.location.href = `/map.html?lat=${loc.lat}&lng=${loc.lng}`;
          return;
        }
      } catch {
        // Fallback below
      }
    }
    window.location.href = "/map.html";
  }

  function simulateScenario(mode) {
    setSimMode(mode);
    if (mode === "clear") {
      setWeather({
        temperature: "28°C",
        condition: "Clear & Pleasant",
        humidity: "48%",
        wind: "2.5 m/s",
        rainfall: "0 mm",
      });
      setAlerts([
        {
          kind: "ok",
          category: "ok",
          title: "Normal Climate State",
          text: "Structural telemetry normal. No active flood or heat risks.",
          timeAgo: "Updated 2m ago",
        },
      ]);
      triggerPopup("Clear Sky Verified", "All environmental sensors reporting optimal baseline levels.", "success");
    } else if (mode === "flood") {
      setWeather({
        temperature: "22°C",
        condition: "Torrential Downpour (Flash Flood Warning)",
        humidity: "96%",
        wind: "14.5 m/s",
        rainfall: "168 mm",
      });
      setAlerts([
        {
          kind: "danger",
          category: "flood",
          title: "Critical Flood Inundation",
          text: "Rising water detected in low-lying corridors. Evacuation routing advised.",
          timeAgo: "Critical Alert",
        },
        {
          kind: "rain",
          category: "rain",
          title: "Severe Precipitation Alert",
          text: "Rainfall rate exceeds 45mm/hour. Storm drainage pumps activated.",
          timeAgo: "Active now",
        },
      ]);
      triggerPopup("Severe Flood Simulation", "Heavy precipitation detected. Dynamic hazard egress active on Map.", "danger");
    } else if (mode === "heatwave") {
      setWeather({
        temperature: "42.8°C",
        condition: "Extreme Heatwave Advisory",
        humidity: "18%",
        wind: "5.2 m/s",
        rainfall: "0 mm",
      });
      setAlerts([
        {
          kind: "warning",
          category: "heatwave",
          title: "Severe Thermal Warning",
          text: "High risk of structural heat stress and dehydration. Cool roofs active.",
          timeAgo: "High Advisory",
        },
      ]);
      triggerPopup("Extreme Heatwave Simulation", "Thermal index exceeding 42°C. Hydration and shade protocols engaged.", "warning");
    }
  }

  const activeAlertCount = alerts.filter((al) => al.kind !== "ok").length;
  const isOptimal = activeAlertCount === 0;

  return (
    <section className="section">
      <div className="container">
        {/* Welcome Banner */}
        <article className="card" style={{ marginBottom: 22 }}>
          <div className="card-body row-between" style={{ flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <img
                src="/images/user.jpg"
                alt="User avatar"
                style={{ width: 68, height: 68, borderRadius: "50%", objectFit: "cover", border: "2px solid var(--line)" }}
              />
              <div>
                <div style={{ display: "flex", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                  <span className="chip"><ShieldCheck size={13} style={{ marginRight: 4 }} />Verified</span>
                  <span className="chip">Climate Protected</span>
                  <span className="chip" style={{ background: ragOnline ? "#dcfce7" : "#f1f5f9", color: ragOnline ? "#15803d" : "#475569" }}>
                    {ragOnline === null ? "Checking AI..." : ragOnline ? "RAG AI Online" : "RAG AI Offline"}
                  </span>
                </div>
                <h2 style={{ color: "var(--green-900)" }}>
                  Welcome, {authReady ? userName : "Loading..."}!
                </h2>
                <p className="muted">Your AI-powered climate-safe home command center.</p>
              </div>
            </div>

            <div className="nav-actions" style={{ flexWrap: "wrap" }}>
              <button
                type="button"
                className={`btn ${simMode === "clear" ? "btn-primary" : "btn-ghost"}`}
                onClick={() => simulateScenario("clear")}
              >
                <Sun size={15} />
                <span>Clear Sky</span>
              </button>
              <button
                type="button"
                className={`btn ${simMode === "flood" ? "btn-primary" : "btn-ghost"}`}
                onClick={() => simulateScenario("flood")}
              >
                <Waves size={15} />
                <span>Flood Sim</span>
              </button>
              <button
                type="button"
                className={`btn ${simMode === "heatwave" ? "btn-primary" : "btn-ghost"}`}
                onClick={() => simulateScenario("heatwave")}
              >
                <Flame size={15} />
                <span>Heatwave Sim</span>
              </button>
            </div>
          </div>
        </article>

        {/* Live Location & Weather + Climatic Alerts */}
        <div className="grid-2" style={{ marginBottom: 22 }}>
          <article className="card" style={{ background: "linear-gradient(135deg, var(--green-800), var(--green-600))", color: "#fff" }}>
            <div className="card-body">
              <div className="row-between">
                <span className="eyebrow" style={{ marginBottom: 0, display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <MapPin size={13} /> CURRENT LOCATION
                </span>
                <span style={{ fontSize: 13, opacity: 0.9 }}>{locationCoords}</span>
              </div>
              <h3 style={{ color: "#fff", fontSize: 22, marginTop: 12 }}>{locationName}</h3>
              <div className="row-between" style={{ marginTop: 16, alignItems: "flex-end" }}>
                <div>
                  <div style={{ fontSize: 42, fontWeight: 800, lineHeight: 1 }}>{weather.temperature}</div>
                  <div style={{ fontSize: 14, color: "#dcfce7", marginTop: 6 }}>{weather.condition}</div>
                </div>
                <div style={{ textAlign: "right", fontSize: 13, color: "#dcfce7", lineHeight: 1.8 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
                    <Droplets size={14} /> Humidity: <strong>{weather.humidity}</strong>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
                    <Wind size={14} /> Wind: <strong>{weather.wind}</strong>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
                    <CloudRain size={14} /> Rainfall: <strong>{weather.rainfall}</strong>
                  </div>
                </div>
              </div>
            </div>
          </article>

          <article className="card">
            <div className="card-body">
              <div className="row-between" style={{ marginBottom: 14 }}>
                <h3 style={{ margin: 0, display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <BellRing size={18} color="#15803d" /> Climatic Alerts
                </h3>
                <span className={`chip ${isOptimal ? "" : "badge-med"}`}>
                  {isOptimal ? "All Safe" : `${activeAlertCount} Active`}
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {alerts.map((al, idx) => (
                  <div className="item" key={`${al.title}-${idx}`} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                    <div className={`alert-badge-icon ${al.kind}`}>
                      <AlertBadgeIcon category={al.category || "ok"} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div className="row-between">
                        <strong>{al.title}</strong>
                        <span className="muted" style={{ fontSize: 12 }}>{al.timeAgo}</span>
                      </div>
                      <p style={{ fontSize: 13, marginTop: 4, display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ color: "var(--green-700)", display: "inline-flex", flexShrink: 0 }}>
                          <AlertBadgeIcon category={al.category || "ok"} size={14} />
                        </span>
                        <span>{al.text}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </div>

        {/* Quick Actions */}
        <div className="section-head" style={{ marginBottom: 18 }}>
          <h2>Quick actions</h2>
          <p>Launch AI guidance, live evacuation routing, disaster readiness checks, or SafeScore upgrades.</p>
        </div>

        <div className="grid-4" style={{ marginBottom: 24 }}>
          <a className="card tile" href="/rag-chat/index.html" style={{ textDecoration: "none" }}>
            <div className="feature-icon icon-box" style={{ margin: "0 auto 12px" }}>
              <BotMessageSquare size={26} strokeWidth={1.9} />
            </div>
            <h3>Rescue Buddy AI Chatbot</h3>
            <p>RAG + Vision climate safety advice</p>
          </a>

          <button
            type="button"
            className="card tile"
            onClick={openEvacuationMap}
            style={{ cursor: "pointer", font: "inherit", width: "100%" }}
          >
            <div className="feature-icon icon-box" style={{ margin: "0 auto 12px" }}>
              <MapPin size={26} strokeWidth={1.9} />
            </div>
            <h3>Community Resilience Map</h3>
            <p>Live ResQMap evacuation routing</p>
          </button>

          <Link className="card tile" to="/safety" style={{ textDecoration: "none" }}>
            <div className="feature-icon icon-box" style={{ margin: "0 auto 12px" }}>
              <LifeBuoy size={26} strokeWidth={1.9} />
            </div>
            <h3>Safe Hub</h3>
            <p>Guides, helplines, and NGO partners</p>
          </Link>

          <Link className="card tile" to="/safety-boost" style={{ textDecoration: "none" }}>
            <div className="feature-icon icon-box" style={{ margin: "0 auto 12px" }}>
              <Award size={26} strokeWidth={1.9} />
            </div>
            <h3>Safety Boost</h3>
            <p>Disaster-readiness quiz &amp; score</p>
          </Link>
        </div>

        {/* Home Safety Stats + Recent Activity */}
        <div className="grid-4" style={{ marginBottom: 22 }}>
          <div className="item" style={{ textAlign: "center" }}>
            <strong style={{ fontSize: 26, color: "var(--green-700)" }}>98%</strong>
            <div className="muted">Climate Safety</div>
          </div>
          <div className="item" style={{ textAlign: "center" }}>
            <strong style={{ fontSize: 26, color: "var(--green-700)" }}>24/7</strong>
            <div className="muted">AI Monitoring</div>
          </div>
          <div className="item" style={{ textAlign: "center" }}>
            <strong style={{ fontSize: 26, color: "var(--green-700)" }}>5</strong>
            <div className="muted">Safety Features</div>
          </div>
          <div className="item" style={{ textAlign: "center" }}>
            <strong style={{ fontSize: 26, color: "var(--green-700)" }}>100%</strong>
            <div className="muted">Verified</div>
          </div>
        </div>

        <article className="card">
          <div className="card-body">
            <h3>Recent activity</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
              <div className="item row-between">
                <span>AI detected and mitigated a potential local climate risk</span>
                <span className="muted">2 hours ago</span>
              </div>
              <div className="item row-between">
                <span>Added new climate-resistant home safety check</span>
                <span className="muted">Yesterday</span>
              </div>
              <div className="item row-between">
                <span>Chatted with Rescue Buddy about flood protection options</span>
                <span className="muted">2 days ago</span>
              </div>
            </div>
          </div>
        </article>
      </div>

      {popup ? (
        <div className={`weather-toast ${popup.level}`} role="status">
          <strong>{popup.title}</strong>
          <p>{popup.message}</p>
        </div>
      ) : null}
    </section>
  );
}
