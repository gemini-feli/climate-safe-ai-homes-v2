import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  Award,
  BookOpenCheck,
  BotMessageSquare,
  ChevronDown,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  UserPlus,
  X,
} from "lucide-react";
import { auth } from "../lib/firebase";

const primaryLinks = [
  { to: "/", label: "Home", Icon: Home },
  { to: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { to: "/safety", label: "Guidance", Icon: BookOpenCheck },
  { to: "/safety-boost", label: "SafeScore", Icon: Award },
];

const moreLinks = [
  { to: "/about", label: "About ClimaNest" },
  { to: "/resilience", label: "Campus Resilience" },
  { to: "/providers", label: "Service Providers" },
];

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    setMoreOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setMoreOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  async function handleLogout() {
    await signOut(auth);
    localStorage.removeItem("userProfile");
    localStorage.removeItem("idToken");
    navigate("/login");
  }

  const isMoreActive = moreLinks.some((item) => location.pathname === item.to);

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        <img src="/images/ClimaNest.jpeg" alt="ClimaNest logo" />
        <div>
          <strong>ClimaNest</strong>
          <span>AI disaster guidance</span>
        </div>
      </Link>

      <button
        type="button"
        className="nav-mobile-toggle"
        aria-label="Toggle navigation"
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen((prev) => !prev)}
      >
        {mobileOpen ? <X size={18} /> : <Menu size={18} />}
      </button>

      <div className={`nav-center-wrap ${mobileOpen ? "open" : ""}`}>
        <nav className="nav-pill-group" aria-label="Primary navigation">
          {primaryLinks.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <Icon size={15} strokeWidth={2.1} />
              <span>{label}</span>
            </NavLink>
          ))}
          <a href="/rag-chat/index.html">
            <BotMessageSquare size={15} strokeWidth={2.1} />
            <span>AI Chat</span>
          </a>
          <a href="/map.html">
            <MapPin size={15} strokeWidth={2.1} />
            <span>Map</span>
          </a>

          <div className="nav-dropdown" ref={dropdownRef}>
            <button
              type="button"
              className={`nav-more-btn ${isMoreActive || moreOpen ? "active" : ""}`}
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((prev) => !prev)}
            >
              <span>More</span>
              <ChevronDown size={14} strokeWidth={2.2} />
            </button>
            {moreOpen ? (
              <div className="nav-dropdown-menu">
                {moreLinks.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => (isActive ? "active" : "")}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
            ) : null}
          </div>
        </nav>

        <div className="nav-actions">
          {user ? (
            <button className="btn btn-ghost" type="button" onClick={handleLogout}>
              <LogOut size={15} />
              <span>Log out</span>
            </button>
          ) : (
            <>
              <Link className="btn btn-ghost" to="/login">
                <LogIn size={15} />
                <span>Log in</span>
              </Link>
              <Link className="btn btn-primary" to="/signup">
                <UserPlus size={15} />
                <span>Sign up</span>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
