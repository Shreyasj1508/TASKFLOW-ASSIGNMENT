const express = require("express");
const { body, param, validationResult } = require("express-validator");
const { getDb } = require("../db/database");
const { authMiddleware } = require("../middleware/auth");

const router = express.Router();

// Helper: get user's role in a project
function getUserRole(db, projectId, userId) {
  const member = db
    .prepare("SELECT role FROM project_members WHERE project_id = ? AND user_id = ?")
    .get(projectId, userId);
  return member ? member.role : null;
}

function getProjectById(db, projectId) {
  return db.prepare("SELECT id FROM projects WHERE id = ?").get(projectId);
}

// GET /api/projects - List all projects for current user
router.get("/", authMiddleware, (req, res) => {
  const db = getDb();
  const projects = db
    .prepare(`
      SELECT p.*, u.name as creator_name, pm.role as my_role,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) as task_count,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'done') as done_count,
        (SELECT COUNT(*) FROM project_members pm2 WHERE pm2.project_id = p.id) as member_count
      FROM projects p
      JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
      JOIN users u ON u.id = p.created_by
      ORDER BY p.created_at DESC
    `)
    .all(req.user.id);
  res.json({ projects });
});

// POST /api/projects - Create project
router.post(
  "/",
  authMiddleware,
  [
    body("name").trim().notEmpty().withMessage("Project name is required"),
    body("description").optional().trim(),
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { name, description } = req.body;
    const db = getDb();

    const result = db
      .prepare("INSERT INTO projects (name, description, created_by) VALUES (?, ?, ?)")
      .run(name, description || null, req.user.id);

    // Creator is automatically admin
    db.prepare("INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'admin')")
      .run(result.lastInsertRowid, req.user.id);

    const project = db
      .prepare(`
        SELECT p.*, u.name as creator_name, 'admin' as my_role, 0 as task_count, 0 as done_count, 1 as member_count
        FROM projects p JOIN users u ON u.id = p.created_by WHERE p.id = ?
      `)
      .get(result.lastInsertRowid);

    res.status(201).json({ project });
  }
);

// GET /api/projects/:id - Get single project
router.get("/:id", authMiddleware, (req, res) => {
  const db = getDb();
  const projectExists = getProjectById(db, req.params.id);
  if (!projectExists) return res.status(404).json({ error: "Project not found" });

  const role = getUserRole(db, req.params.id, req.user.id);
  if (!role) return res.status(403).json({ error: "Access denied" });

  const project = db
    .prepare(`
      SELECT p.*, u.name as creator_name, ? as my_role,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) as task_count,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'done') as done_count
      FROM projects p JOIN users u ON u.id = p.created_by WHERE p.id = ?
    `)
    .get(role, req.params.id);

  const members = db
    .prepare(`
      SELECT u.id, u.name, u.email, pm.role, pm.joined_at
      FROM project_members pm JOIN users u ON u.id = pm.user_id
      WHERE pm.project_id = ?
    `)
    .all(req.params.id);

  res.json({ project, members });
});

// PUT /api/projects/:id - Update project (admin only)
router.put(
  "/:id",
  authMiddleware,
  [
    param("id").isInt({ min: 1 }).withMessage("Invalid project id"),
    body("name").trim().notEmpty().withMessage("Project name is required"),
  ],
  (req, res) => {
    const db = getDb();
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

    const projectExists = getProjectById(db, req.params.id);
    if (!projectExists) return res.status(404).json({ error: "Project not found" });

    const role = getUserRole(db, req.params.id, req.user.id);
    if (role !== "admin") return res.status(403).json({ error: "Admin access required" });

    const { name, description } = req.body;
    db.prepare("UPDATE projects SET name = ?, description = ? WHERE id = ?")
      .run(name, description || null, req.params.id);

    res.json({ message: "Project updated" });
  }
);

// DELETE /api/projects/:id - Delete project (admin only)
router.delete("/:id", authMiddleware, (req, res) => {
  const db = getDb();
  const projectExists = getProjectById(db, req.params.id);
  if (!projectExists) return res.status(404).json({ error: "Project not found" });

  const role = getUserRole(db, req.params.id, req.user.id);
  if (role !== "admin") return res.status(403).json({ error: "Admin access required" });

  db.prepare("DELETE FROM projects WHERE id = ?").run(req.params.id);
  res.json({ message: "Project deleted" });
});

// POST /api/projects/:id/members - Add member (admin only)
router.post(
  "/:id/members",
  authMiddleware,
  [
    param("id").isInt({ min: 1 }).withMessage("Invalid project id"),
    body("userId").isInt({ min: 1 }).withMessage("Valid userId is required"),
    body("memberRole")
      .optional()
      .isIn(["admin", "member"])
      .withMessage("memberRole must be admin or member"),
  ],
  (req, res) => {
  const db = getDb();
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

  const projectExists = getProjectById(db, req.params.id);
  if (!projectExists) return res.status(404).json({ error: "Project not found" });

  const role = getUserRole(db, req.params.id, req.user.id);
  if (role !== "admin") return res.status(403).json({ error: "Admin access required" });

  const { userId, memberRole = "member" } = req.body;

  const user = db.prepare("SELECT id, name, email FROM users WHERE id = ?").get(userId);
  if (!user) return res.status(404).json({ error: "User not found" });

  try {
    db.prepare(
      "INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?) ON CONFLICT(project_id, user_id) DO UPDATE SET role = ?"
    ).run(req.params.id, userId, memberRole, memberRole);

    res.json({ message: "Member added", user, role: memberRole });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// DELETE /api/projects/:id/members/:userId - Remove member (admin only)
router.delete(
  "/:id/members/:userId",
  authMiddleware,
  [
    param("id").isInt({ min: 1 }).withMessage("Invalid project id"),
    param("userId").isInt({ min: 1 }).withMessage("Invalid user id"),
  ],
  (req, res) => {
  const db = getDb();
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

  const projectExists = getProjectById(db, req.params.id);
  if (!projectExists) return res.status(404).json({ error: "Project not found" });

  const role = getUserRole(db, req.params.id, req.user.id);
  if (role !== "admin") return res.status(403).json({ error: "Admin access required" });

  if (parseInt(req.params.userId) === req.user.id) {
    return res.status(400).json({ error: "Cannot remove yourself from the project" });
  }

  db.prepare("DELETE FROM project_members WHERE project_id = ? AND user_id = ?")
    .run(req.params.id, req.params.userId);

  res.json({ message: "Member removed" });
});

module.exports = router;
