import { useState } from "react";
import { Link } from "react-router-dom";
import { signupUser } from "../api/authApi";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSignup(event) {
    event.preventDefault();
    setMessage("");
    setLoading(true);
    try {
      await signupUser({ email, password, name });
      setOk(true);
      setMessage("Signup successful. Please log in.");
    } catch (error) {
      setOk(false);
      setMessage(error.message || "Signup failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-visual signup">
        <div>
          <h1>Join ClimaNest</h1>
          <p>
            Personalized precautions and recovery steps for a changing climate.
          </p>
        </div>
      </section>
      <section className="auth-panel">
        <form className="auth-card" onSubmit={handleSignup}>
          <h2>Create your account</h2>
          <p>Start with a safer, greener plan for your home.</p>
          <label htmlFor="name">Name</label>
          <input
            id="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
            required
          />
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter email"
            required
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter password"
            required
          />
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Sign up"}
          </button>
          <p className="status" style={{ color: ok ? "#166534" : "#b91c1c" }}>
            {message}
          </p>
          <p>
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </form>
      </section>
    </div>
  );
}
