const BASE_URL = "/api";

function getToken() {
  return localStorage.getItem("token");
}

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export const api = {
  // Auth
  signup: (body) => request("/auth/signup", { method: "POST", body }),
  login: (body) => request("/auth/login", { method: "POST", body }),
  me: () => request("/auth/me"),
  searchUsers: (q) => request(`/auth/users?q=${encodeURIComponent(q)}`),

  // Dashboard
  dashboard: () => request("/dashboard"),

  // Projects
  getProjects: () => request("/projects"),
  createProject: (body) => request("/projects", { method: "POST", body }),
  getProject: (id) => request(`/projects/${id}`),
  updateProject: (id, body) => request(`/projects/${id}`, { method: "PUT", body }),
  deleteProject: (id) => request(`/projects/${id}`, { method: "DELETE" }),
  addMember: (projectId, body) => request(`/projects/${projectId}/members`, { method: "POST", body }),
  removeMember: (projectId, userId) => request(`/projects/${projectId}/members/${userId}`, { method: "DELETE" }),

  // Tasks
  getTasks: (projectId, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/projects/${projectId}/tasks${qs ? `?${qs}` : ""}`);
  },
  createTask: (projectId, body) => request(`/projects/${projectId}/tasks`, { method: "POST", body }),
  updateTask: (projectId, taskId, body) => request(`/projects/${projectId}/tasks/${taskId}`, { method: "PUT", body }),
  deleteTask: (projectId, taskId) => request(`/projects/${projectId}/tasks/${taskId}`, { method: "DELETE" }),
};
