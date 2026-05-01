const express = require("express");
const { getDb } = require("../db/database");
const { authMiddleware } = require("../middleware/auth");

const router = express.Router();

// GET /api/dashboard - Aggregated stats for current user
router.get("/", authMiddleware, (req, res) => {
  const db = getDb();
  const userId = req.user.id;

  // Projects user is part of
  const projects = db
    .prepare(`
      SELECT p.id, p.name, pm.role,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) as total_tasks,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'done') as done_tasks
      FROM projects p
      JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
    `)
    .all(userId);

  // Tasks assigned to user
  const myTasks = db
    .prepare(`
      SELECT t.*, p.name as project_name
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = ?
      WHERE t.assigned_to = ?
      ORDER BY t.due_date ASC NULLS LAST, t.created_at DESC
      LIMIT 10
    `)
    .all(userId, userId);

  // Overdue tasks (across all user's projects)
  const today = new Date().toISOString().split("T")[0];
  const overdueTasks = db
    .prepare(`
      SELECT t.*, p.name as project_name, u.name as assigned_to_name
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = ?
      LEFT JOIN users u ON u.id = t.assigned_to
      WHERE t.due_date < ? AND t.status != 'done'
      ORDER BY t.due_date ASC
      LIMIT 10
    `)
    .all(userId, today);

  // Status breakdown across all user's projects
  const statusBreakdown = db
    .prepare(`
      SELECT t.status, COUNT(*) as count
      FROM tasks t
      JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = ?
      GROUP BY t.status
    `)
    .all(userId);

  // Recent activity (recently updated tasks)
  const recentActivity = db
    .prepare(`
      SELECT t.id, t.title, t.status, t.updated_at, p.name as project_name, u.name as assigned_to_name
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = ?
      LEFT JOIN users u ON u.id = t.assigned_to
      ORDER BY t.updated_at DESC
      LIMIT 8
    `)
    .all(userId);

  res.json({
    projects,
    myTasks,
    overdueTasks,
    statusBreakdown,
    recentActivity,
    summary: {
      totalProjects: projects.length,
      totalTasks: statusBreakdown.reduce((a, b) => a + b.count, 0),
      doneTasks: statusBreakdown.find((s) => s.status === "done")?.count || 0,
      overdueTasks: overdueTasks.length,
      myActiveTasks: myTasks.filter((t) => t.status !== "done").length,
    },
  });
});

module.exports = router;
