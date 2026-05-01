import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { format, isPast, parseISO } from "date-fns";

const STATUSES = ["todo", "in-progress", "done"];

export default function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("tasks");
  const [taskModal, setTaskModal] = useState(null); // null | "create" | taskObj
  const [memberModal, setMemberModal] = useState(false);
  const [filter, setFilter] = useState({ status: "", priority: "" });

  const isAdmin = project?.my_role === "admin";

  const load = async () => {
    const [projData, taskData] = await Promise.all([
      api.getProject(id),
      api.getTasks(id),
    ]);
    setProject(projData.project);
    setMembers(projData.members);
    setTasks(taskData.tasks);
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  const filteredTasks = tasks.filter((t) => {
    if (filter.status && t.status !== filter.status) return false;
    if (filter.priority && t.priority !== filter.priority) return false;
    return true;
  });

  const tasksByStatus = STATUSES.reduce((acc, s) => {
    acc[s] = filteredTasks.filter((t) => t.status === s);
    return acc;
  }, {});

  const handleDeleteProject = async () => {
    if (!confirm("Delete this project and all its tasks?")) return;
    await api.deleteProject(id);
    navigate("/projects");
  };

  const handleDeleteTask = async (taskId) => {
    if (!confirm("Delete this task?")) return;
    await api.deleteTask(id, taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const handleStatusChange = async (task, newStatus) => {
    const updated = await api.updateTask(id, task.id, { ...task, status: newStatus });
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated.task : t)));
  };

  if (loading) return <div className="loading-screen" style={{ height: "60vh" }}><div className="spinner" /></div>;
  if (!project) return <div style={{ color: "var(--danger)" }}>Project not found</div>;

  const progress = project.task_count > 0 ? Math.round((project.done_count / project.task_count) * 100) : 0;

  return (
    <div style={{ maxWidth: 1100 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 28 }}>
        <div style={{ flex: 1 }}>
          <button onClick={() => navigate("/projects")}
            style={{ background: "none", border: "none", color: "var(--text-3)", cursor: "pointer", fontSize: 12, marginBottom: 8, display: "flex", alignItems: "center", gap: 4, fontFamily: "var(--font-mono)", padding: 0 }}>
            ← Back to Projects
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <h1 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em" }}>
              {project.name}
            </h1>
            <span className={`badge badge-${project.my_role}`}>{project.my_role}</span>
          </div>
          {project.description && (
            <p style={{ color: "var(--text-3)", fontSize: 13, marginTop: 6 }}>{project.description}</p>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 12 }}>
            <span style={{ fontSize: 11, color: "var(--text-3)" }}>
              {members.length} member{members.length !== 1 ? "s" : ""}
            </span>
            <span style={{ fontSize: 11, color: "var(--text-3)" }}>
              {project.task_count} tasks · {progress}% done
            </span>
            <div className="progress-bar" style={{ width: 120 }}>
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>

        {isAdmin && (
          <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
            <button className="btn btn-danger btn-sm" onClick={handleDeleteProject}>Delete</button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="tabs">
        <button className={`tab ${tab === "tasks" ? "active" : ""}`} onClick={() => setTab("tasks")}>Tasks ({tasks.length})</button>
        <button className={`tab ${tab === "team" ? "active" : ""}`} onClick={() => setTab("team")}>Team ({members.length})</button>
      </div>

      {tab === "tasks" && (
        <>
          {/* Filters & actions */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
            <select className="input" style={{ width: 140 }} value={filter.status}
              onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))}>
              <option value="">All Status</option>
              <option value="todo">To Do</option>
              <option value="in-progress">In Progress</option>
              <option value="done">Done</option>
            </select>
            <select className="input" style={{ width: 140 }} value={filter.priority}
              onChange={(e) => setFilter((f) => ({ ...f, priority: e.target.value }))}>
              <option value="">All Priority</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            <div style={{ flex: 1 }} />
            <button className="btn btn-primary" onClick={() => setTaskModal("create")}>+ Add Task</button>
          </div>

          {/* Kanban columns */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, alignItems: "start" }}>
            {STATUSES.map((status) => (
              <KanbanColumn
                key={status}
                status={status}
                tasks={tasksByStatus[status]}
                onEdit={(t) => setTaskModal(t)}
                onDelete={handleDeleteTask}
                onStatusChange={handleStatusChange}
                isAdmin={isAdmin}
                currentUserId={user.id}
              />
            ))}
          </div>

          {filteredTasks.length === 0 && (
            <div className="empty-state" style={{ gridColumn: "1/-1" }}>
              <div className="empty-icon">◎</div>
              <h3>No tasks yet</h3>
              <p style={{ fontSize: 12, marginBottom: 16 }}>Add your first task to this project</p>
              <button className="btn btn-primary" onClick={() => setTaskModal("create")}>Add Task</button>
            </div>
          )}
        </>
      )}

      {tab === "team" && (
        <TeamTab
          members={members}
          projectId={id}
          isAdmin={isAdmin}
          currentUserId={user.id}
          onUpdate={load}
        />
      )}

      {(taskModal === "create" || (taskModal && typeof taskModal === "object")) && (
        <TaskModal
          task={taskModal === "create" ? null : taskModal}
          projectId={id}
          members={members}
          onClose={() => setTaskModal(null)}
          onSaved={(task, isNew) => {
            if (isNew) setTasks((prev) => [task, ...prev]);
            else setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
            setTaskModal(null);
          }}
        />
      )}
    </div>
  );
}

function KanbanColumn({ status, tasks, onEdit, onDelete, onStatusChange, isAdmin, currentUserId }) {
  const colors = { todo: "var(--text-3)", "in-progress": "var(--info)", done: "var(--accent-2)" };
  const labels = { todo: "TO DO", "in-progress": "IN PROGRESS", done: "DONE" };

  return (
    <div>
      <div style={{
        display: "flex", alignItems: "center", gap: 8, marginBottom: 12, padding: "0 4px",
      }}>
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: colors[status], flexShrink: 0 }} />
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", color: colors[status] }}>
          {labels[status]}
        </span>
        <span style={{ marginLeft: "auto", fontSize: 11, color: "var(--text-3)", background: "var(--bg-3)", padding: "1px 7px", borderRadius: 99 }}>
          {tasks.length}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {tasks.map((t) => (
          <TaskCard
            key={t.id}
            task={t}
            onEdit={() => onEdit(t)}
            onDelete={() => onDelete(t.id)}
            onStatusChange={(s) => onStatusChange(t, s)}
            canEdit={isAdmin || t.created_by === currentUserId || t.assigned_to === currentUserId}
          />
        ))}
        {tasks.length === 0 && (
          <div style={{
            padding: "24px 12px", border: "1px dashed var(--border)", borderRadius: "var(--radius)",
            textAlign: "center", color: "var(--text-3)", fontSize: 11,
          }}>
            No tasks
          </div>
        )}
      </div>
    </div>
  );
}

function TaskCard({ task, onEdit, onDelete, onStatusChange, canEdit }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const isOverdue = task.due_date && task.status !== "done" && isPast(parseISO(task.due_date));

  return (
    <div className="card" style={{ padding: "14px", position: "relative", cursor: "pointer" }}
      onClick={canEdit ? onEdit : undefined}>
      {/* Priority indicator */}
      <div style={{
        position: "absolute", top: 0, left: 0, width: 3, height: "100%",
        background: task.priority === "high" ? "var(--danger)" : task.priority === "medium" ? "var(--warn)" : "var(--border)",
        borderRadius: "var(--radius) 0 0 var(--radius)",
      }} />
      <div style={{ paddingLeft: 8 }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 13, color: "var(--text)", fontFamily: "var(--font-mono)", lineHeight: 1.4, flex: 1 }}>
            {task.title}
          </span>
          {canEdit && (
            <div style={{ position: "relative" }} onClick={(e) => e.stopPropagation()}>
              <button className="btn btn-ghost btn-sm" onClick={() => setMenuOpen(!menuOpen)} style={{ padding: "2px 6px" }}>
                ⋯
              </button>
              {menuOpen && (
                <div style={{
                  position: "absolute", right: 0, top: "100%", background: "var(--bg-3)",
                  border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 4,
                  zIndex: 10, minWidth: 140,
                }}>
                  <button onClick={() => { onEdit(); setMenuOpen(false); }}
                    style={{ display: "block", width: "100%", textAlign: "left", padding: "7px 10px", background: "none", border: "none", color: "var(--text)", fontSize: 12, fontFamily: "var(--font-mono)", cursor: "pointer", borderRadius: 3 }}
                    onMouseOver={(e) => e.currentTarget.style.background = "var(--bg-4)"}
                    onMouseOut={(e) => e.currentTarget.style.background = "none"}
                  >Edit Task</button>
                  {STATUSES.filter((s) => s !== task.status).map((s) => (
                    <button key={s} onClick={() => { onStatusChange(s); setMenuOpen(false); }}
                      style={{ display: "block", width: "100%", textAlign: "left", padding: "7px 10px", background: "none", border: "none", color: "var(--text-2)", fontSize: 12, fontFamily: "var(--font-mono)", cursor: "pointer", borderRadius: 3 }}
                      onMouseOver={(e) => e.currentTarget.style.background = "var(--bg-4)"}
                      onMouseOut={(e) => e.currentTarget.style.background = "none"}
                    >
                      → Move to {s}
                    </button>
                  ))}
                  <div className="divider" style={{ margin: "4px 0" }} />
                  <button onClick={() => { onDelete(); setMenuOpen(false); }}
                    style={{ display: "block", width: "100%", textAlign: "left", padding: "7px 10px", background: "none", border: "none", color: "var(--danger)", fontSize: 12, fontFamily: "var(--font-mono)", cursor: "pointer", borderRadius: 3 }}>
                    Delete
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {task.description && (
          <p style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 8, overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
            {task.description}
          </p>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <span className={`badge badge-${task.priority}`}>{task.priority}</span>
          {task.due_date && (
            <span className={`badge ${isOverdue ? "badge-overdue" : ""}`} style={!isOverdue ? { background: "var(--bg-4)", color: "var(--text-3)" } : {}}>
              {isOverdue ? "!" : ""} {task.due_date}
            </span>
          )}
          {task.assigned_to_name && (
            <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 4 }}>
              <div className="avatar" style={{ width: 20, height: 20, fontSize: 9 }}>
                {task.assigned_to_name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
              </div>
              <span style={{ fontSize: 10, color: "var(--text-3)" }}>{task.assigned_to_name.split(" ")[0]}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TeamTab({ members, projectId, isAdmin, currentUserId, onUpdate }) {
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [error, setError] = useState("");

  const handleSearch = async (q) => {
    setSearch(q);
    if (q.length < 2) { setSearchResults([]); return; }
    const data = await api.searchUsers(q);
    const existingIds = members.map((m) => m.id);
    setSearchResults(data.users.filter((u) => !existingIds.includes(u.id)));
  };

  const addMember = async (userId, role = "member") => {
    try {
      await api.addMember(projectId, { userId, memberRole: role });
      await onUpdate();
      setShowAdd(false);
      setSearch("");
      setSearchResults([]);
    } catch (err) {
      setError(err.message);
    }
  };

  const removeMember = async (userId) => {
    if (!confirm("Remove this member from the project?")) return;
    await api.removeMember(projectId, userId);
    await onUpdate();
  };

  return (
    <div style={{ maxWidth: 600 }}>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
        {isAdmin && <button className="btn btn-primary btn-sm" onClick={() => setShowAdd(!showAdd)}>+ Add Member</button>}
      </div>

      {showAdd && isAdmin && (
        <div className="card" style={{ marginBottom: 20, padding: 16 }}>
          <div className="input-group" style={{ marginBottom: 8 }}>
            <label>Search Users by Name or Email</label>
            <input className="input" placeholder="Type to search..." value={search} onChange={(e) => handleSearch(e.target.value)} />
          </div>
          {error && <div className="error-msg">{error}</div>}
          {searchResults.length > 0 && (
            <div style={{ border: "1px solid var(--border)", borderRadius: "var(--radius)", overflow: "hidden" }}>
              {searchResults.map((u) => (
                <div key={u.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", borderBottom: "1px solid var(--border)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div className="avatar">{u.name.slice(0, 2).toUpperCase()}</div>
                    <div>
                      <div style={{ fontSize: 13, color: "var(--text)" }}>{u.name}</div>
                      <div style={{ fontSize: 11, color: "var(--text-3)" }}>{u.email}</div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => addMember(u.id, "member")}>+ Member</button>
                    <button className="btn btn-sm" onClick={() => addMember(u.id, "admin")}
                      style={{ background: "var(--accent-dim)", color: "var(--accent)", border: "1px solid #f0a50030" }}>
                      + Admin
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {members.map((m) => (
          <div key={m.id} className="card" style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: 12 }}>
            <div className="avatar" style={{ width: 40, height: 40, fontSize: 14 }}>
              {m.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text)" }}>
                {m.name} {m.id === currentUserId && <span style={{ fontSize: 10, color: "var(--text-3)" }}>(you)</span>}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-3)" }}>{m.email}</div>
            </div>
            <span className={`badge badge-${m.role}`}>{m.role}</span>
            {isAdmin && m.id !== currentUserId && (
              <button className="btn btn-danger btn-sm" onClick={() => removeMember(m.id)}>Remove</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function TaskModal({ task, projectId, members, onClose, onSaved }) {
  const isEdit = !!task;
  const [form, setForm] = useState({
    title: task?.title || "",
    description: task?.description || "",
    status: task?.status || "todo",
    priority: task?.priority || "medium",
    assigned_to: task?.assigned_to || "",
    due_date: task?.due_date || "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handle = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const payload = { ...form, assigned_to: form.assigned_to || null, due_date: form.due_date || null };
      if (isEdit) {
        const data = await api.updateTask(projectId, task.id, payload);
        onSaved(data.task, false);
      } else {
        const data = await api.createTask(projectId, payload);
        onSaved(data.task, true);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">{isEdit ? "Edit Task" : "New Task"}</span>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={submit} className="modal-form">
          <div className="input-group">
            <label>Title *</label>
            <input className="input" name="title" placeholder="Task title..." value={form.title} onChange={handle} required />
          </div>
          <div className="input-group">
            <label>Description</label>
            <textarea className="input" name="description" placeholder="Describe the task..." value={form.description} onChange={handle} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="input-group">
              <label>Status</label>
              <select className="input" name="status" value={form.status} onChange={handle}>
                <option value="todo">To Do</option>
                <option value="in-progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>
            <div className="input-group">
              <label>Priority</label>
              <select className="input" name="priority" value={form.priority} onChange={handle}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="input-group">
              <label>Assign To</label>
              <select className="input" name="assigned_to" value={form.assigned_to} onChange={handle}>
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label>Due Date</label>
              <input className="input" name="due_date" type="date" value={form.due_date} onChange={handle} />
            </div>
          </div>
          {error && <div className="error-msg">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Saving..." : isEdit ? "Save Changes" : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
