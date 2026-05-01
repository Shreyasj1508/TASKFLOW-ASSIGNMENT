import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { formatDistanceToNow, isPast, parseISO } from "date-fns";

const STATUS_COLORS = {
  todo: "var(--text-3)",
  "in-progress": "var(--info)",
  done: "var(--accent-2)",
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.dashboard().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-screen" style={{ height: "60vh" }}><div className="spinner" /></div>;
  if (!data) return null;

  const { summary, projects, myTasks, overdueTasks, recentActivity, statusBreakdown } = data;
  const total = summary.totalTasks || 1;
  const safeProjects = projects || [];
  const adminCount = safeProjects.filter((p) => p?.my_role === "admin").length;
  const memberCount = safeProjects.filter((p) => p?.my_role === "member").length;

  return (
    <div style={{ maxWidth: 1100 }}>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.12em", marginBottom: 4 }}>
          WELCOME BACK
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 32, fontWeight: 800, letterSpacing: "-0.02em" }}>
            {user?.name?.split(" ")[0]}'s Dashboard
          </h1>
          {safeProjects.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {safeProjects.map((p) => {
                const role = (p?.my_role || "member").toLowerCase();
                return (
                <span key={p.id} className={`badge badge-${role}`} style={{ fontSize: 10, padding: "4px 8px" }}>
                  {role.toUpperCase()}
                </span>
              )})}
            </div>
          )}
        </div>
      </div>
      
      {/* Quick note about roles */}
      {safeProjects.length > 0 && (
        <div style={{ 
          background: "var(--bg-2)", 
          border: "1px solid var(--border)", 
          borderRadius: "var(--radius)",
          padding: 12,
          marginBottom: 20,
          fontSize: 12,
          color: "var(--text-2)"
        }}>
          ℹ️ You have <strong>{safeProjects.length}</strong> project{safeProjects.length !== 1 ? "s" : ""} with roles: 
          {adminCount > 0 && <span> <strong className="badge badge-admin">{adminCount} Admin</strong></span>}
          {memberCount > 0 && <span> · <strong className="badge badge-member">{memberCount} Member</strong></span>}
        </div>
      )}

      {/* Stats row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 28 }}>
        {[
          { label: "Projects", value: summary.totalProjects, icon: "⬡", color: "var(--accent)" },
          { label: "Total Tasks", value: summary.totalTasks, icon: "◎", color: "var(--info)" },
          { label: "Completed", value: summary.doneTasks, icon: "✓", color: "var(--accent-2)" },
          { label: "Overdue", value: summary.overdueTasks, icon: "!", color: summary.overdueTasks > 0 ? "var(--danger)" : "var(--text-3)" },
        ].map((s) => (
          <div key={s.label} className="card" style={{ padding: "20px 20px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <span style={{ fontSize: 10, letterSpacing: "0.1em", color: "var(--text-3)", textTransform: "uppercase" }}>{s.label}</span>
              <span style={{ color: s.color, fontSize: 16 }}>{s.icon}</span>
            </div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 36, fontWeight: 800, color: s.color, lineHeight: 1 }}>
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {/* Main content */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
        {/* Status breakdown */}
        <div className="card">
          <SectionHeader title="Task Breakdown" />
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {["todo", "in-progress", "done"].map((status) => {
              const count = statusBreakdown.find((s) => s.status === status)?.count || 0;
              const pct = Math.round((count / total) * 100);
              return (
                <div key={status}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span className={`badge badge-${status}`}>{status}</span>
                    </div>
                    <span style={{ fontSize: 12, color: "var(--text-2)" }}>{count} ({pct}%)</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill"
                      style={{ width: `${pct}%`, background: STATUS_COLORS[status] }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* My Tasks */}
        <div className="card">
          <SectionHeader title="My Assigned Tasks" />
          {myTasks.length === 0 ? (
            <div style={{ color: "var(--text-3)", fontSize: 12, textAlign: "center", padding: "20px 0" }}>
              No tasks assigned to you yet.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {myTasks.slice(0, 5).map((t) => (
                <div key={t.id}
                  onClick={() => navigate(`/projects/${t.project_id}`)}
                  style={{
                    display: "flex", alignItems: "center", gap: 10, padding: "8px 10px",
                    background: "var(--bg-3)", borderRadius: "var(--radius)",
                    cursor: "pointer", transition: "var(--transition)",
                    border: "1px solid var(--border)",
                  }}
                  onMouseOver={(e) => e.currentTarget.style.borderColor = "var(--border-2)"}
                  onMouseOut={(e) => e.currentTarget.style.borderColor = "var(--border)"}
                >
                  <span className={`badge badge-${t.status}`} style={{ flexShrink: 0 }}>{t.status}</span>
                  <span style={{ flex: 1, fontSize: 12, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</span>
                  <span style={{ fontSize: 10, color: "var(--text-3)", flexShrink: 0 }}>{t.project_name}</span>
                </div>
              ))}
              {myTasks.length > 5 && (
                <div style={{ fontSize: 11, color: "var(--text-3)", textAlign: "center" }}>
                  +{myTasks.length - 5} more tasks
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom row */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {/* Overdue tasks */}
        <div className="card">
          <SectionHeader title="Overdue Tasks" accent="var(--danger)" />
          {overdueTasks.length === 0 ? (
            <div style={{ color: "var(--text-3)", fontSize: 12, textAlign: "center", padding: "20px 0" }}>
              ✓ No overdue tasks. Great job!
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {overdueTasks.map((t) => (
                <div key={t.id}
                  onClick={() => navigate(`/projects/${t.project_id}`)}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    padding: "8px 10px", background: "var(--danger-dim)",
                    border: "1px solid #ff444430", borderRadius: "var(--radius)",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</div>
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>{t.project_name} · {t.assigned_to_name || "Unassigned"}</div>
                  </div>
                  <span className="badge badge-overdue" style={{ flexShrink: 0, marginLeft: 8 }}>
                    {t.due_date}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent activity */}
        <div className="card">
          <SectionHeader title="Recent Activity" />
          {recentActivity.length === 0 ? (
            <div style={{ color: "var(--text-3)", fontSize: 12, textAlign: "center", padding: "20px 0" }}>
              No activity yet. Create some tasks!
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {recentActivity.map((t) => (
                <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                  <span className={`badge badge-${t.status}`} style={{ flexShrink: 0 }}>{t.status}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</div>
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>{t.project_name}</div>
                  </div>
                  <span style={{ fontSize: 10, color: "var(--text-3)", flexShrink: 0 }}>
                    {formatDistanceToNow(new Date(t.updated_at), { addSuffix: true })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ title, accent }) {
  return (
    <div style={{ marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ width: 3, height: 16, background: accent || "var(--accent)", borderRadius: 2, display: "block" }} />
      <h3 style={{ fontFamily: "var(--font-display)", fontSize: 14, fontWeight: 700, color: "var(--text)" }}>{title}</h3>
    </div>
  );
}
