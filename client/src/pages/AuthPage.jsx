import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function AuthPage() {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login, signup } = useAuth();
  const navigate = useNavigate();

  const handle = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      if (mode === "login") await login(form.email, form.password);
      else await signup(form.name, form.email, form.password);
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh", background: "var(--bg)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: 20, position: "relative", overflow: "hidden",
    }}>
      {/* Background grid */}
      <div style={{
        position: "absolute", inset: 0, opacity: 0.03,
        backgroundImage: "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
        backgroundSize: "40px 40px",
      }} />
      {/* Glow */}
      <div style={{
        position: "absolute", width: 600, height: 600, borderRadius: "50%",
        background: "radial-gradient(circle, #f0a50012 0%, transparent 70%)",
        top: "50%", left: "50%", transform: "translate(-50%, -50%)", pointerEvents: "none",
      }} />

      <div style={{ width: "100%", maxWidth: 400, position: "relative", zIndex: 1 }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{
            fontFamily: "var(--font-display)", fontSize: 36, fontWeight: 800,
            letterSpacing: "-0.03em", color: "var(--text)",
          }}>
            TASK<span style={{ color: "var(--accent)" }}>FLOW</span>
          </div>
          <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.15em", marginTop: 4 }}>
            TEAM TASK MANAGER
          </div>
        </div>

        <div className="card" style={{ padding: 32 }}>
          {/* Tabs */}
          <div style={{ display: "flex", gap: 4, marginBottom: 24, background: "var(--bg-3)", padding: 4, borderRadius: "var(--radius)" }}>
            {["login", "signup"].map((m) => (
              <button key={m} onClick={() => { setMode(m); setError(""); }}
                style={{
                  flex: 1, padding: "8px", border: "none", borderRadius: "calc(var(--radius) - 2px)",
                  background: mode === m ? "var(--bg-4)" : "transparent",
                  color: mode === m ? "var(--text)" : "var(--text-3)",
                  fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700,
                  letterSpacing: "0.08em", textTransform: "uppercase", cursor: "pointer",
                  transition: "var(--transition)",
                  boxShadow: mode === m ? "0 1px 4px rgba(0,0,0,0.3)" : "none",
                }}>
                {m === "login" ? "Sign In" : "Sign Up"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {mode === "signup" && (
              <div className="input-group">
                <label>Full Name</label>
                <input className="input" name="name" placeholder="John Doe"
                  value={form.name} onChange={handle} required />
              </div>
            )}
            <div className="input-group">
              <label>Email</label>
              <input className="input" name="email" type="email" placeholder="you@example.com"
                value={form.email} onChange={handle} required />
            </div>
            <div className="input-group">
              <label>Password</label>
              <input className="input" name="password" type="password" placeholder="••••••••"
                value={form.password} onChange={handle} required minLength={6} />
            </div>

            {error && <div className="error-msg">{error}</div>}

            <button type="submit" className="btn btn-primary" disabled={loading}
              style={{ width: "100%", justifyContent: "center", marginTop: 4, padding: "12px" }}>
              {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <div style={{ marginTop: 20, textAlign: "center", fontSize: 12, color: "var(--text-3)" }}>
            {mode === "login" ? (
              <>No account? <button onClick={() => setMode("signup")}
                style={{ background: "none", border: "none", color: "var(--accent)", cursor: "pointer", fontFamily: "var(--font-mono)", fontSize: 12 }}>
                Sign up free
              </button></>
            ) : (
              <>Already have an account? <button onClick={() => setMode("login")}
                style={{ background: "none", border: "none", color: "var(--accent)", cursor: "pointer", fontFamily: "var(--font-mono)", fontSize: 12 }}>
                Sign in
              </button></>
            )}
          </div>
        </div>

        <div style={{ textAlign: "center", marginTop: 16, fontSize: 10, color: "var(--text-3)", letterSpacing: "0.08em" }}>
          BUILT FOR TEAMS · ROLE-BASED ACCESS · REAL-TIME TRACKING
        </div>
      </div>
    </div>
  );
}
