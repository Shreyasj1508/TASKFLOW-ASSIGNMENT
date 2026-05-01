import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/auth");
  };

  const initials = user?.name?.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) || "?";

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      {/* Sidebar */}
      <aside style={{
        width: 220, background: "var(--bg-2)", borderRight: "1px solid var(--border)",
        display: "flex", flexDirection: "column", flexShrink: 0,
      }}>
        {/* Logo */}
        <div style={{ padding: "24px 20px 16px", borderBottom: "1px solid var(--border)" }}>
          <div style={{
            fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 800,
            letterSpacing: "-0.02em", color: "var(--text)",
          }}>
            TASK<span style={{ color: "var(--accent)" }}>FLOW</span>
          </div>
          <div style={{ fontSize: 10, color: "var(--text-3)", letterSpacing: "0.12em", marginTop: 2 }}>
            TEAM MANAGER
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: "12px 10px", display: "flex", flexDirection: "column", gap: 2 }}>
          <NavItem to="/dashboard" icon="◈" label="Dashboard" />
          <NavItem to="/projects" icon="⬡" label="Projects" />
        </nav>

        {/* User */}
        <div style={{
          padding: "16px 16px", borderTop: "1px solid var(--border)",
          display: "flex", alignItems: "center", gap: 10,
        }}>
          <div className="avatar" style={{ fontSize: 11 }}>{initials}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {user?.name}
            </div>
            <div style={{ fontSize: 10, color: "var(--text-3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {user?.email}
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Logout"
            style={{
              background: "none", border: "none", cursor: "pointer",
              color: "var(--text-3)", fontSize: 14, padding: 4,
              borderRadius: "var(--radius)", transition: "var(--transition)",
            }}
            onMouseOver={(e) => e.currentTarget.style.color = "var(--danger)"}
            onMouseOut={(e) => e.currentTarget.style.color = "var(--text-3)"}
          >
            ⏻
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main style={{ flex: 1, overflowY: "auto", padding: "32px 36px" }}>
        <Outlet />
      </main>
    </div>
  );
}

function NavItem({ to, icon, label }) {
  return (
    <NavLink
      to={to}
      style={({ isActive }) => ({
        display: "flex", alignItems: "center", gap: 10,
        padding: "9px 12px", borderRadius: "var(--radius)",
        textDecoration: "none", transition: "var(--transition)",
        background: isActive ? "var(--accent-dim)" : "transparent",
        color: isActive ? "var(--accent)" : "var(--text-3)",
        border: isActive ? "1px solid #f0a50030" : "1px solid transparent",
        fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase",
        fontFamily: "var(--font-mono)",
      })}
      onMouseOver={(e) => {
        if (!e.currentTarget.classList.contains("active")) {
          e.currentTarget.style.background = "var(--bg-3)";
          e.currentTarget.style.color = "var(--text)";
        }
      }}
      onMouseOut={(e) => {
        if (!e.currentTarget.style.background.includes("accent")) {
          // React router handles active class
        }
      }}
    >
      <span style={{ fontSize: 14 }}>{icon}</span>
      {label}
    </NavLink>
  );
}
