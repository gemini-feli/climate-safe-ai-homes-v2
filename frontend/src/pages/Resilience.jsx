import { useMemo, useState } from "react";

const initialOrgs = [
  { id: "roosevelt-high", name: "Roosevelt High School", tag: "school", score: 85, updated: "2024-01-15", issues: 3 },
  { id: "jefferson-elementary", name: "Jefferson Elementary", tag: "school", score: 72, updated: "2024-01-14", issues: 7 },
  { id: "state-university", name: "State University", tag: "college", score: 91, updated: "2024-01-16", issues: 2 },
  { id: "community-college", name: "Community College", tag: "college", score: 68, updated: "2024-01-13", issues: 5 },
];

const initialIssues = [
  {
    id: "1",
    title: "Blocked emergency exit in west wing",
    description:
      "The emergency exit in the west wing is blocked by storage equipment.",
    category: "emergency-exits",
    organization: "roosevelt-high",
    severity: "high",
    location: "West Wing, 2nd Floor",
    author: "student",
    timestamp: "2024-01-15T10:30:00Z",
    status: "open",
  },
  {
    id: "2",
    title: "Fire extinguisher missing in chemistry lab",
    description: "The fire extinguisher near the chemistry lab entrance is missing.",
    category: "fire-safety",
    organization: "state-university",
    severity: "critical",
    location: "Science Building, Room 204",
    author: "teacher",
    timestamp: "2024-01-14T14:15:00Z",
    status: "in-progress",
  },
  {
    id: "3",
    title: "Cracked foundation in gymnasium",
    description: "Visible cracks in the gymnasium foundation walls.",
    category: "structural",
    organization: "jefferson-elementary",
    severity: "medium",
    location: "Main Gymnasium",
    author: "teacher",
    timestamp: "2024-01-13T09:20:00Z",
    status: "open",
  },
];

const emptyForm = {
  title: "",
  organization: "",
  category: "",
  severity: "",
  location: "",
  description: "",
};

export default function Resilience() {
  const [role, setRole] = useState("student");
  const [orgs] = useState(initialOrgs);
  const [issues, setIssues] = useState(initialIssues);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const orgMap = useMemo(
    () => Object.fromEntries(orgs.map((org) => [org.id, org.name])),
    [orgs],
  );

  function submit(event) {
    event.preventDefault();
    if (!form.title || !form.organization || !form.category || !form.severity || !form.description) {
      return;
    }
    setIssues((current) => [
      {
        ...form,
        id: String(Date.now()),
        author: role,
        timestamp: new Date().toISOString(),
        status: "open",
      },
      ...current,
    ]);
    setForm(emptyForm);
    setOpen(false);
  }

  return (
    <section className="section">
      <div className="container">
        <div className="row-between" style={{ marginBottom: 24 }}>
          <div>
            <span className="chip">Organization dashboard</span>
            <h2>Campus resilience</h2>
            <p className="muted">Report infrastructure issues that affect disaster readiness.</p>
          </div>
          <div className="nav-actions">
            <button
              className={`btn ${role === "student" ? "btn-primary" : "btn-ghost"}`}
              type="button"
              onClick={() => setRole("student")}
            >
              Student
            </button>
            <button
              className={`btn ${role === "teacher" ? "btn-primary" : "btn-ghost"}`}
              type="button"
              onClick={() => setRole("teacher")}
            >
              Teacher
            </button>
          </div>
        </div>

        <div className="split">
          <aside className="card">
            <div className="card-body">
              <h3>Resilience scores</h3>
              {orgs.map((org) => (
                <div className="org-card" key={org.id} style={{ marginTop: 12 }}>
                  <div className="row-between">
                    <strong>{org.name}</strong>
                    <span className="chip">{org.tag}</span>
                  </div>
                  <div className="progress">
                    <span style={{ width: `${org.score}%` }} />
                  </div>
                  <div className="row-between muted">
                    <span>
                      Updated {org.updated} · {org.issues} issues
                    </span>
                    <strong>{org.score}/100</strong>
                  </div>
                </div>
              ))}
            </div>
          </aside>

          <section className="card">
            <div className="card-body">
              <button className="btn btn-primary" type="button" onClick={() => setOpen(true)}>
                Report infrastructure issue
              </button>
              <h3 style={{ marginTop: 20 }}>Recent issues</h3>
              {issues.map((issue) => (
                <article className="issue" key={issue.id} style={{ marginTop: 14 }}>
                  <div className="row-between">
                    <strong>{issue.title}</strong>
                    <span className={`chip ${issue.severity === "medium" ? "badge-med" : "badge-high"}`}>
                      {issue.severity}
                    </span>
                  </div>
                  <p className="muted">
                    {issue.author} · {new Date(issue.timestamp).toLocaleString()} · {issue.location}
                  </p>
                  <p>{issue.description}</p>
                  <div className="nav-actions" style={{ marginTop: 10 }}>
                    <span className="chip">{issue.category}</span>
                    <span className="chip">{orgMap[issue.organization]}</span>
                    <span className="chip">{issue.status}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>

      {open ? (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(event) => event.stopPropagation()} onSubmit={submit}>
            <h2>Report infrastructure issue</h2>
            <label>Issue title</label>
            <input
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              required
            />
            <label>Organization</label>
            <select
              value={form.organization}
              onChange={(event) => setForm({ ...form, organization: event.target.value })}
              required
            >
              <option value="">Select organization</option>
              {orgs.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
            <label>Category</label>
            <select
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value })}
              required
            >
              <option value="">Select category</option>
              <option value="emergency-exits">Emergency exits</option>
              <option value="fire-safety">Fire safety</option>
              <option value="structural">Structural</option>
              <option value="other">Other</option>
            </select>
            <label>Severity</label>
            <select
              value={form.severity}
              onChange={(event) => setForm({ ...form, severity: event.target.value })}
              required
            >
              <option value="">Select severity</option>
              <option value="low">low</option>
              <option value="medium">medium</option>
              <option value="high">high</option>
              <option value="critical">critical</option>
            </select>
            <label>Location</label>
            <input
              value={form.location}
              onChange={(event) => setForm({ ...form, location: event.target.value })}
            />
            <label>Description</label>
            <textarea
              rows="4"
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              required
            />
            <div className="actions">
              <button className="btn btn-primary" type="submit">
                Submit report
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}
