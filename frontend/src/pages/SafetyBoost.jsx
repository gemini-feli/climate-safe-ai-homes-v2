import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  Droplets,
  Flame,
  Package,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from "lucide-react";

const TARGET_SCORE = 750;
const STORAGE_KEY = "safeScoreQuizResult";

const QUIZ_QUESTIONS = [
  {
    id: "drainage",
    category: "Flood & Drainage",
    prompt:
      "Are your home's rainwater drains, roof gutters, and floor outlets clear and protected against water backflow?",
    actionText: "Book Plumbing & Drainage Check",
    actionTo: "/providers?category=plumbing",
    options: [
      { label: "Yes, cleared and flood-protected", points: 110, risk: "Low" },
      { label: "Partially clear, needs seasonal cleaning", points: 55, risk: "Medium" },
      { label: "No, water collects near my home", points: 0, risk: "High" },
    ],
  },
  {
    id: "electrical",
    category: "Electrical Safety",
    prompt:
      "Has your electrical wiring been audited in the last 3 years, with working MCB/RCCB circuit breakers?",
    actionText: "Book Electrical Safety Audit",
    actionTo: "/providers?category=electrical",
    options: [
      { label: "Yes, audited with working breakers", points: 110, risk: "Low" },
      { label: "Breakers installed, wiring is older", points: 55, risk: "Medium" },
      { label: "No audit or exposed/tripping wiring", points: 0, risk: "High" },
    ],
  },
  {
    id: "fire",
    category: "Fire Readiness",
    prompt:
      "Do you have working smoke detectors and an accessible ABC fire extinguisher at home?",
    actionText: "Get Fire Safety Equipment",
    actionTo: "/providers?category=fire",
    options: [
      { label: "Yes, both installed and tested", points: 100, risk: "Low" },
      { label: "Only smoke detector or extinguisher", points: 50, risk: "Medium" },
      { label: "Neither installed yet", points: 0, risk: "High" },
    ],
  },
  {
    id: "structural",
    category: "Structural Safety",
    prompt:
      "Are your foundation, load-bearing walls, and roof free of major cracks, seepage, or loose fixtures?",
    actionText: "Book Structural Assessment",
    actionTo: "/providers?category=structural",
    options: [
      { label: "Yes, structurally sound", points: 120, risk: "High" },
      { label: "Minor cracks or wall dampness", points: 60, risk: "Medium" },
      { label: "Visible damage or never inspected", points: 0, risk: "Low" },
    ],
  },
  {
    id: "kit",
    category: "Emergency Kit",
    prompt:
      "Do you have a packed 72-hour emergency kit (water, flashlight, first-aid, medicines, backup power, IDs)?",
    actionText: "Browse Emergency Kits",
    actionTo: "/providers?category=kits",
    options: [
      { label: "Yes, packed and easy to grab", points: 100 },
      { label: "Some items, not organized in one bag", points: 50 },
      { label: "No emergency kit prepared", points: 0 },
    ],
  },
  {
    id: "shutoff",
    category: "Utility Shut-Offs",
    prompt:
      "Does everyone in your home know how to turn off the main power, water, and gas valves during a disaster?",
    actionText: "Review Preparedness Steps",
    actionHref: "/rag-chat/index.html",
    options: [
      { label: "Yes, everyone knows how", points: 105 },
      { label: "Only one person knows", points: 55 },
      { label: "No, we haven't checked them", points: 0 },
    ],
  },
  {
    id: "evacuation",
    category: "Evacuation Plan",
    prompt:
      "Have you identified your nearest safe relief shelter and evacuation route in case of flooding or fire?",
    actionText: "Open Evacuation Map",
    actionHref: "/map.html",
    options: [
      { label: "Yes, route and shelter are planned", points: 105 },
      { label: "Rough idea, not practiced yet", points: 55 },
      { label: "No evacuation plan yet", points: 0 },
    ],
  },
];

const recommendations = [
  {
    title: "Fix drainage system",
    text: "Blocked drainage increases flood risk",
    tag: "Plumbing",
    points: "+200 points",
    cost: "₹15,000 - ₹25,000",
    level: "High",
    to: "/providers?category=plumbing",
  },
  {
    title: "Electrical wiring audit",
    text: "Old wiring poses a fire hazard",
    tag: "Electrical",
    points: "+150 points",
    cost: "₹8,000 - ₹12,000",
    level: "Medium",
    to: "/providers?category=electrical",
  },
  {
    title: "Install fire extinguisher",
    text: "Missing fire safety equipment",
    tag: "Fire Safety",
    points: "+100 points",
    cost: "₹2,000 - ₹5,000",
    level: "Medium",
    to: "/providers?category=fire",
  },
  {
    title: "Structural safety check",
    text: "Foundation assessment needed",
    tag: "Structural",
    points: "+180 points",
    cost: "₹10,000 - ₹18,000",
    level: "High",
    to: "/providers?category=structural",
  },
];

const services = [
  { to: "/providers?category=plumbing", title: "Plumbing", text: "Drainage, pipes, water systems", Icon: Droplets },
  { to: "/providers?category=electrical", title: "Electrical", text: "Wiring, safety audits, repairs", Icon: Zap },
  { to: "/providers?category=fire", title: "Fire safety", text: "Equipment, alarms, inspections", Icon: Flame },
  { to: "/providers?category=structural", title: "Structural", text: "Foundation, walls, roof checks", Icon: Building2 },
  { to: "/providers?category=kits", title: "Emergency kits", text: "Disaster preparedness supplies", Icon: Package },
];

function getCertification(score) {
  if (score >= 600) return { verdict: "Disaster Ready", badge: "Level 3 Certified" };
  if (score >= 400) return { verdict: "Moderately Ready", badge: "Level 2 Certified" };
  return { verdict: "Needs Upgrades", badge: "Level 1 — Action Needed" };
}

export default function SafetyBoost() {
  const [scoreState, setScoreState] = useState({
    score: 480,
    floodRisk: "Low",
    fireRisk: "Low",
    structuralSafety: "High",
  });
  const [quizOpen, setQuizOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState(Array(QUIZ_QUESTIONS.length).fill(null));
  const [quizResult, setQuizResult] = useState(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved.score === "number") {
        setScoreState(saved);
      }
    } catch {
      // Ignore malformed storage
    }
  }, []);

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape" && quizOpen) setQuizOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [quizOpen]);

  function openQuiz() {
    setStepIndex(0);
    setAnswers(Array(QUIZ_QUESTIONS.length).fill(null));
    setQuizResult(null);
    setQuizOpen(true);
  }

  function finishQuiz() {
    let totalScore = 0;
    const gaps = [];

    QUIZ_QUESTIONS.forEach((q, idx) => {
      const chosenOpt = q.options[answers[idx] ?? 2];
      totalScore += chosenOpt.points;
      if (chosenOpt.points < q.options[0].points) {
        gaps.push({
          category: q.category,
          missingPts: q.options[0].points - chosenOpt.points,
          actionText: q.actionText,
          actionTo: q.actionTo,
          actionHref: q.actionHref,
        });
      }
    });

    const floodRisk = QUIZ_QUESTIONS[0].options[answers[0] ?? 2].risk;
    const elecRisk = QUIZ_QUESTIONS[1].options[answers[1] ?? 2].risk;
    const fireOptRisk = QUIZ_QUESTIONS[2].options[answers[2] ?? 2].risk;
    const fireRisk =
      elecRisk === "High" || fireOptRisk === "High"
        ? "High"
        : elecRisk === "Medium" || fireOptRisk === "Medium"
          ? "Medium"
          : "Low";
    const structuralSafety = QUIZ_QUESTIONS[3].options[answers[3] ?? 2].risk;

    const nextState = {
      score: Math.min(TARGET_SCORE, Math.max(0, totalScore)),
      floodRisk,
      fireRisk,
      structuralSafety,
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    setScoreState(nextState);
    setQuizResult({ ...nextState, gaps });
  }

  const pct = Math.round((scoreState.score / TARGET_SCORE) * 100);
  const remaining = Math.max(0, TARGET_SCORE - scoreState.score);
  const cert = getCertification(scoreState.score);
  const activeQuestion = QUIZ_QUESTIONS[stepIndex];
  const isLastStep = stepIndex === QUIZ_QUESTIONS.length - 1;

  return (
    <section className="section">
      <div className="container">
        <div className="section-head">
          <span className="chip">SafeScore Boost</span>
          <h2>Turn your home into a disaster-ready space</h2>
          <p>Check your readiness, book trusted services, raise your score, and stay resilient.</p>
        </div>

        <article className="card" style={{ marginBottom: 28 }}>
          <div className="card-body">
            <div className="row-between" style={{ marginBottom: 14, flexWrap: "wrap" }}>
              <span className="chip">
                <Award size={13} style={{ marginRight: 5 }} />
                {cert.badge}
              </span>
              <button className="btn btn-ghost" type="button" onClick={openQuiz}>
                <Sparkles size={15} />
                <span>Take Disaster-Readiness Quiz</span>
              </button>
            </div>
            <div className="row-between">
              <div>
                <div style={{ fontSize: 40, fontWeight: 800, color: "#166534" }}>{scoreState.score}</div>
                <div className="muted">Current score · {cert.verdict}</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 40, fontWeight: 800, color: "#166534" }}>{TARGET_SCORE}</div>
                <div className="muted">Target score</div>
              </div>
            </div>
            <div className="progress">
              <span style={{ width: `${pct}%` }} />
            </div>
            <div className="row-between muted">
              <span>Current progress: {pct}%</span>
              <span>{remaining > 0 ? `+${remaining} points to target` : "Target score achieved!"}</span>
            </div>
          </div>
        </article>

        <h2 style={{ marginBottom: 16 }}>Personalized recommendations</h2>
        <div className="grid-2">
          {recommendations.map((item) => (
            <article className="card" key={item.title}>
              <div className="card-body">
                <div className="row-between">
                  <h3>{item.title}</h3>
                  <span className={`chip ${item.level === "High" ? "badge-high" : "badge-med"}`}>
                    {item.level}
                  </span>
                </div>
                <p>{item.text}</p>
                <div className="row-between" style={{ margin: "12px 0" }}>
                  <span className="chip">{item.tag}</span>
                  <strong style={{ color: "#166534", display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <TrendingUp size={15} />
                    {item.points}
                  </strong>
                </div>
                <p>Estimated cost: {item.cost}</p>
                <Link className="btn btn-primary" to={item.to} style={{ marginTop: 12, width: "100%" }}>
                  Book service
                </Link>
              </div>
            </article>
          ))}
        </div>

        <h2 style={{ margin: "32px 0 16px" }}>Book verified services</h2>
        <div className="grid-3">
          {services.map(({ to, title, text, Icon }) => (
            <Link className="tile" to={to} key={title}>
              <div className="feature-icon icon-box" style={{ margin: "0 auto 12px" }}>
                <Icon size={24} strokeWidth={1.9} />
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </Link>
          ))}
        </div>

        <div className="grid-2" style={{ marginTop: 28 }}>
          <article className="card">
            <div className="card-body">
              <h3>Recent improvements</h3>
              <div className="item" style={{ marginTop: 12 }}>
                <div>
                  <strong>Smoke detector installation</strong>
                  <p>Completed 2 days ago</p>
                </div>
                <strong style={{ color: "#166534" }}>+80</strong>
              </div>
              <div className="item" style={{ marginTop: 10 }}>
                <div>
                  <strong>Emergency kit setup</strong>
                  <p>Completed 1 week ago</p>
                </div>
                <strong style={{ color: "#166534" }}>+120</strong>
              </div>
            </div>
          </article>
          <article className="card">
            <div className="card-body">
              <h3>Insurance savings</h3>
              <div className="row-between">
                <span>Previous premium</span>
                <span style={{ textDecoration: "line-through" }}>₹12,000</span>
              </div>
              <div className="row-between">
                <span>Current premium</span>
                <strong style={{ color: "#166534" }}>₹8,500</strong>
              </div>
              <div className="row-between" style={{ marginTop: 12 }}>
                <strong>Annual savings</strong>
                <strong style={{ color: "#166534", fontSize: 22 }}>₹3,500</strong>
              </div>
            </div>
          </article>
        </div>

        {/* Emergency Readiness Dashboard */}
        <article className="card" style={{ marginTop: 28 }}>
          <div className="card-body">
            <div className="row-between" style={{ marginBottom: 16 }}>
              <h3 style={{ margin: 0 }}>Emergency readiness summary</h3>
              <span className="chip">{cert.badge}</span>
            </div>
            <div className="grid-3" style={{ textAlign: "center" }}>
              <div className="item">
                <strong style={{ fontSize: 26, color: scoreState.floodRisk === "Low" ? "#166534" : scoreState.floodRisk === "Medium" ? "#92400e" : "#b91c1c" }}>
                  {scoreState.floodRisk}
                </strong>
                <div className="muted">Flood risk</div>
              </div>
              <div className="item">
                <strong style={{ fontSize: 26, color: scoreState.fireRisk === "Low" ? "#166534" : scoreState.fireRisk === "Medium" ? "#92400e" : "#b91c1c" }}>
                  {scoreState.fireRisk}
                </strong>
                <div className="muted">Fire risk</div>
              </div>
              <div className="item">
                <strong style={{ fontSize: 26, color: scoreState.structuralSafety === "High" ? "#166534" : scoreState.structuralSafety === "Medium" ? "#92400e" : "#b91c1c" }}>
                  {scoreState.structuralSafety}
                </strong>
                <div className="muted">Structural safety</div>
              </div>
            </div>
          </div>
        </article>

        <div style={{ textAlign: "center", paddingTop: 32 }}>
          <h3 style={{ fontSize: 24, color: "var(--green-900)", marginBottom: 8 }}>
            Ready to boost your safety score?
          </h3>
          <p className="muted" style={{ marginBottom: 16 }}>
            Take our 1-minute disaster-readiness quiz to check if your house is prepared.
          </p>
          <button className="btn btn-primary" type="button" onClick={openQuiz} style={{ minWidth: 260 }}>
            <Sparkles size={16} />
            <span>Boost My Score Now</span>
          </button>
        </div>
      </div>

      {quizOpen ? (
        <div className="modal-backdrop" onClick={() => setQuizOpen(false)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="row-between" style={{ alignItems: "flex-start" }}>
              <div>
                <span className="chip">
                  {quizResult ? getCertification(quizResult.score).badge : activeQuestion.category}
                </span>
                <h2 style={{ marginTop: 10, color: "var(--green-900)" }}>
                  Is Your House Disaster Ready?
                </h2>
                <p className="muted">
                  {quizResult
                    ? "Assessment complete"
                    : `Question ${stepIndex + 1} of ${QUIZ_QUESTIONS.length}`}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setQuizOpen(false)}
                aria-label="Close quiz"
                style={{ padding: "8px 10px" }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="progress">
              <span
                style={{
                  width: `${quizResult ? 100 : Math.round(((stepIndex + 1) / QUIZ_QUESTIONS.length) * 100)}%`,
                }}
              />
            </div>

            {!quizResult ? (
              <div>
                <h3 style={{ margin: "12px 0 16px", color: "var(--ink)" }}>{activeQuestion.prompt}</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {activeQuestion.options.map((opt, idx) => {
                    const selected = answers[stepIndex] === idx;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        className={`quiz-option ${selected ? "selected" : ""}`}
                        onClick={() => {
                          const next = [...answers];
                          next[stepIndex] = idx;
                          setAnswers(next);
                        }}
                      >
                        <span>{opt.label}</span>
                        <strong>+{opt.points} pts</strong>
                      </button>
                    );
                  })}
                </div>
                <div className="row-between" style={{ marginTop: 20 }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={stepIndex === 0}
                    onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  >
                    <ArrowLeft size={15} />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={answers[stepIndex] === null}
                    onClick={() => (isLastStep ? finishQuiz() : setStepIndex((i) => i + 1))}
                  >
                    <span>{isLastStep ? "Check My Readiness" : "Next"}</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="item" style={{ textAlign: "center", background: "var(--green-50)", marginBottom: 16 }}>
                  <div style={{ fontSize: 38, fontWeight: 800, color: "#166534" }}>
                    {quizResult.score} / {TARGET_SCORE}
                  </div>
                  <strong style={{ fontSize: 18 }}>{getCertification(quizResult.score).verdict}</strong>
                  <p className="muted" style={{ marginTop: 4 }}>
                    {quizResult.score >= 600
                      ? "Your home is well prepared for climate hazards."
                      : "Complete the upgrades below to make your house disaster ready."}
                  </p>
                </div>

                <strong style={{ display: "block", marginBottom: 10 }}>Recommended score boosts:</strong>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 18 }}>
                  {quizResult.gaps.length ? (
                    quizResult.gaps.map((gap) => (
                      <div className="quiz-gap" key={gap.category}>
                        <span>
                          <strong>{gap.category}:</strong> +{gap.missingPts} pts available
                        </span>
                        {gap.actionTo ? (
                          <Link to={gap.actionTo} onClick={() => setQuizOpen(false)}>
                            {gap.actionText} →
                          </Link>
                        ) : (
                          <a href={gap.actionHref}>{gap.actionText} →</a>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="item" style={{ textAlign: "center", color: "#166534", fontWeight: 700 }}>
                      All 7 disaster-readiness checks passed!
                    </div>
                  )}
                </div>

                <div className="row-between">
                  <button type="button" className="btn btn-ghost" onClick={openQuiz}>
                    Retake Quiz
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => setQuizOpen(false)}>
                    Done &amp; View Score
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
