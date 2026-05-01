const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "taskflow.db");

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initSchema();
  }
  return db;
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_members (
      project_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'member')),
      joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (project_id, user_id),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo', 'in-progress', 'done')),
      priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high')),
      assigned_to INTEGER,
      due_date TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  
  seedData();
}

function seedData() {
  const bcrypt = require("bcryptjs");
  
  // Check if data already exists
  const userCount = db.prepare("SELECT COUNT(*) as count FROM users").get().count;
  if (userCount > 0) return;
  
  // Create test users
  const adminHash = bcrypt.hashSync("admin123", 12);
  const memberHash = bcrypt.hashSync("member123", 12);
  
  const admin = db.prepare(
    "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)"
  ).run("Alice Admin", "admin@taskflow.com", adminHash);
  
  const member = db.prepare(
    "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)"
  ).run("Bob Member", "member@taskflow.com", memberHash);
  
  // Create test project
  const project = db.prepare(
    "INSERT INTO projects (name, description, created_by) VALUES (?, ?, ?)"
  ).run("Test Project", "Role-based access demo project", admin.lastInsertRowid);
  
  // Add users to project with different roles
  db.prepare(
    "INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)"
  ).run(project.lastInsertRowid, admin.lastInsertRowid, "admin");
  
  db.prepare(
    "INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)"
  ).run(project.lastInsertRowid, member.lastInsertRowid, "member");
  
  // Create test tasks
  db.prepare(
    "INSERT INTO tasks (project_id, title, description, status, priority, created_by) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(project.lastInsertRowid, "Setup database", "Initialize project database", "done", "high", admin.lastInsertRowid);
  
  db.prepare(
    "INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(project.lastInsertRowid, "Build API", "Create REST API endpoints", "in-progress", "high", member.lastInsertRowid, admin.lastInsertRowid);
  
  console.log("✅ Test data seeded successfully");
}

module.exports = { getDb };
