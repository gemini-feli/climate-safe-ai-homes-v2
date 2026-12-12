import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { fetchUserProfile } from "../api/authApi";
import { auth } from "../lib/firebase";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();
    setMessage("");
    setLoading(true);
    try {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const idToken = await credential.user.getIdToken();
      const profile = await fetchUserProfile(idToken);

      localStorage.setItem("userProfile", JSON.stringify(profile));
      localStorage.setItem("idToken", idToken);
      navigate("/dashboard");
    } catch (error) {
      setMessage(error.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot() {
    if (!email) {
      setMessage("Enter your email first.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      setMessage("Password reset email sent.");
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-visual login">
        <div>
          <h1>Welcome to a safer home</h1>
          <p>Sign in for AI guidance before, during, and after a disaster.</p>
        </div>
      </section>
      <section className="auth-panel">
        <form className="auth-card" onSubmit={handleLogin}>
          <h2>Welcome back</h2>
          <p>Continue building a climate-resilient, disaster-ready space.</p>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter your email"
            required
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            required
          />
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Log in"}
          </button>
          <button className="btn btn-ghost" type="button" onClick={handleForgot}>
            Forgot password
          </button>
          <p className="status">{message}</p>
          <p>
            New here? <Link to="/signup">Create an account</Link>
          </p>
        </form>
      </section>
    </div>
  );
}
