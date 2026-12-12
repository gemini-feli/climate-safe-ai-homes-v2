import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import About from "./pages/About";
import Dashboard from "./pages/Dashboard";
import LandingPage from "./pages/LandingPage";
import Login from "./pages/Login";
import Providers from "./pages/Providers";
import Resilience from "./pages/Resilience";
import Safety from "./pages/Safety";
import SafetyBoost from "./pages/SafetyBoost";
import Signup from "./pages/Signup";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/landingpage.html" element={<Navigate to="/" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/index.html" element={<Dashboard />} />
          <Route path="/about" element={<About />} />
          <Route path="/about.html" element={<Navigate to="/about" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/login.html" element={<Navigate to="/login" replace />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/signup.html" element={<Navigate to="/signup" replace />} />
          <Route path="/safety" element={<Safety />} />
          <Route path="/safety.html" element={<Navigate to="/safety" replace />} />
          <Route path="/safety-boost" element={<SafetyBoost />} />
          <Route path="/safety boost.html" element={<Navigate to="/safety-boost" replace />} />
          <Route path="/safety%20boost.html" element={<Navigate to="/safety-boost" replace />} />
          <Route path="/resilience" element={<Resilience />} />
          <Route path="/resellience.html" element={<Navigate to="/resilience" replace />} />
          <Route path="/providers" element={<Providers />} />
          <Route path="/providers.html" element={<Navigate to="/providers" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
