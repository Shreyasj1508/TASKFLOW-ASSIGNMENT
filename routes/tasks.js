const express = require("express");
const { body, param, validationResult } = require("express-validator");
const { getDb } = require("../db/database");
const { authMiddleware } = require("../middleware/auth");

const router = express.Router({ mergeParams: true });

function getUserRole(db, projectId, userId) {
  const member = db
    .prepare("SELECT role FROM project_members WHERE project_id = ? AND user_id = ?")
    .get(projectId, userId);
  return member ? member.role : null;
}

function projectExists(db, projectId) {
  return !!db.prepare("SELECT id FROM projects WHERE id = ?").get(projectId);
}

// GET /api/projects/:projectId/tasks
router.get("/", authMiddleware, (req, res) => {
  const db = getDb();
  if (!projectExists(db, req.params.projectId)) {
    return res.status(404).json({ error: "Project not found" });
  }

  const role = getUserRole(db, req.params.projectId, req.user.id);
  if (!role) return res.status(403).json({ error: "Access denied" });

  const { status, assigned_to, priority } = req.query;
  let query = `
    SELECT t.*, 
      u.name as assigned_to_name,
      c.name as created_by_name
    FROM tasks t
    LEFT JOIN users u ON u.id = t.assigned_to
    LEFT JOIN users c ON c.id = t.created_by
    WHERE t.project_id = ?
  `;
  const params = [req.params.projectId];

  if (status) { query += " AND t.status = ?"; params.push(status); }
  if (assigned_to) { query += " AND t.assigned_to = ?"; params.push(assigned_to); }
  if (priority) { query += " AND t.priority = ?"; params.push(priority); }

  query += " ORDER BY t.created_at DESC";

  const tasks = db.prepare(query).all(...params);
  res.json({ tasks });
});

// POST /api/projects/:projectId/tasks
router.post(
  "/",
  authMiddleware,
  [
    param("projectId").isInt({ min: 1 }).withMessage("Invalid project id"),
    body("title").trim().notEmpty().withMessage("Task title is required"),
    body("status").optional().isIn(["todo", "in-progress", "done"]),
    body("priority").optional().isIn(["low", "medium", "high"]),
    body("assigned_to").optional({ nullable: true }).isInt({ min: 1 }),
    body("due_date").optional({ nullable: true }).isISO8601().withMessage("due_date must be a valid ISO date"),
  ],
  (req, res) => {
    const db = getDb();
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

    if (!projectExists(db, req.params.projectId)) {
      return res.status(404).json({ error: "Project not found" });
    }

    const role = getUserRole(db, req.params.projectId, req.user.id);
    if (!role) return res.status(403).json({ error: "Access denied" });

    const { title, description, status = "todo", priority = "medium", assigned_to, due_date } = req.body;

    // Validate assigned_to is a project member
    if (assigned_to) {
      const memberCheck = getUserRole(db, req.params.projectId, assigned_to);
      if (!memberCheck) return res.status(400).json({ error: "Assigned user is not a project member" });
    }

    const result = db
      .prepare(`
        INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(req.params.projectId, title, description || null, status, priority, assigned_to || null, due_date || null, req.user.id);

    const task = db
      .prepare(`
        SELECT t.*, u.name as assigned_to_name, c.name as created_by_name
        FROM tasks t
        LEFT JOIN users u ON u.id = t.assigned_to
        LEFT JOIN users c ON c.id = t.created_by
        WHERE t.id = ?
      `)
      .get(result.lastInsertRowid);

    res.status(201).json({ task });
  }
);

// GET /api/projects/:projectId/tasks/:taskId
router.get("/:taskId", authMiddleware, (req, res) => {
  const db = getDb();
  if (!projectExists(db, req.params.projectId)) {
    return res.status(404).json({ error: "Project not found" });
  }

  const role = getUserRole(db, req.params.projectId, req.user.id);
  if (!role) return res.status(403).json({ error: "Access denied" });

  const task = db
    .prepare(`
      SELECT t.*, u.name as assigned_to_name, c.name as created_by_name
      FROM tasks t
      LEFT JOIN users u ON u.id = t.assigned_to
      LEFT JOIN users c ON c.id = t.created_by
      WHERE t.id = ? AND t.project_id = ?
    `)
    .get(req.params.taskId, req.params.projectId);

  if (!task) return res.status(404).json({ error: "Task not found" });
  res.json({ task });
});

// PUT /api/projects/:projectId/tasks/:taskId
router.put(
  "/:taskId",
  authMiddleware,
  [
    param("projectId").isInt({ min: 1 }).withMessage("Invalid project id"),
    param("taskId").isInt({ min: 1 }).withMessage("Invalid task id"),
    body("title").optional().trim().notEmpty(),
    body("status").optional().isIn(["todo", "in-progress", "done"]),
    body("priority").optional().isIn(["low", "medium", "high"]),
    body("assigned_to").optional({ nullable: true }).isInt({ min: 1 }),
    body("due_date").optional({ nullable: true }).isISO8601().withMessage("due_date must be a valid ISO date"),
  ],
  (req, res) => {
    const db = getDb();
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

    if (!projectExists(db, req.params.projectId)) {
      return res.status(404).json({ error: "Project not found" });
    }

    const role = getUserRole(db, req.params.projectId, req.user.id);
    if (!role) return res.status(403).json({ error: "Access denied" });

    const task = db
      .prepare("SELECT * FROM tasks WHERE id = ? AND project_id = ?")
      .get(req.params.taskId, req.params.projectId);
    if (!task) return res.status(404).json({ error: "Task not found" });

    const {
      title = task.title,
      description = task.description,
      status = task.status,
      priority = task.priority,
      assigned_to = task.assigned_to,
      due_date = task.due_date,
    } = req.body;

    if (assigned_to && assigned_to !== task.assigned_to) {
      const memberCheck = getUserRole(db, req.params.projectId, assigned_to);
      if (!memberCheck) return res.status(400).json({ error: "Assigned user is not a project member" });
    }

    db.prepare(`
      UPDATE tasks SET title = ?, description = ?, status = ?, priority = ?,
        assigned_to = ?, due_date = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(title, description, status, priority, assigned_to || null, due_date || null, req.params.taskId);

    const updated = db
      .prepare(`
        SELECT t.*, u.name as assigned_to_name, c.name as created_by_name
        FROM tasks t
        LEFT JOIN users u ON u.id = t.assigned_to
        LEFT JOIN users c ON c.id = t.created_by
        WHERE t.id = ?
      `)
      .get(req.params.taskId);

    res.json({ task: updated });
  }
);

// DELETE /api/projects/:projectId/tasks/:taskId (admin or task creator)
router.delete("/:taskId", authMiddleware, (req, res) => {
  const db = getDb();
  if (!projectExists(db, req.params.projectId)) {
    return res.status(404).json({ error: "Project not found" });
  }

  const role = getUserRole(db, req.params.projectId, req.user.id);
  if (!role) return res.status(403).json({ error: "Access denied" });

  const task = db
    .prepare("SELECT * FROM tasks WHERE id = ? AND project_id = ?")
    .get(req.params.taskId, req.params.projectId);
  if (!task) return res.status(404).json({ error: "Task not found" });

  if (role !== "admin" && task.created_by !== req.user.id) {
    return res.status(403).json({ error: "Only admins or task creators can delete tasks" });
  }

  db.prepare("DELETE FROM tasks WHERE id = ?").run(req.params.taskId);
  res.json({ message: "Task deleted" });
});

module.exports = router;
