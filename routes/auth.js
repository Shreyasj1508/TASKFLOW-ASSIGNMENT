const express = require("express");
const bcrypt = require("bcryptjs");
const { body, validationResult } = require("express-validator");
const { getDb } = require("../db/database");
const { generateToken, authMiddleware } = require("../middleware/auth");

const router = express.Router();

// POST /api/auth/signup
router.post(
  "/signup",
  [
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("email").isEmail().normalizeEmail().withMessage("Valid email required"),
    body("password")
      .isLength({ min: 6 })
      .withMessage("Password must be at least 6 characters"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { name, email, password } = req.body;
    const db = getDb();

    try {
      const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
      if (existing) {
        return res.status(409).json({ error: "Email already registered" });
      }

      const password_hash = await bcrypt.hash(password, 12);
      const result = db
        .prepare("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)")
        .run(name, email, password_hash);

      const user = { id: result.lastInsertRowid, name, email };
      const token = generateToken(user);

      res.status(201).json({ token, user });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// POST /api/auth/login
router.post(
  "/login",
  [
    body("email").isEmail().normalizeEmail().withMessage("Valid email required"),
    body("password").notEmpty().withMessage("Password is required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { email, password } = req.body;
    const db = getDb();

    try {
      const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const safeUser = { id: user.id, name: user.name, email: user.email };
      const token = generateToken(safeUser);

      res.json({ token, user: safeUser });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  }
);

// GET /api/auth/me
router.get("/me", authMiddleware, (req, res) => {
  const db = getDb();
  const user = db
    .prepare("SELECT id, name, email, created_at FROM users WHERE id = ?")
    .get(req.user.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({ user });
});

// GET /api/auth/users - Search users for assignment
router.get("/users", authMiddleware, (req, res) => {
  const db = getDb();
  const { q } = req.query;
  let users;
  if (q) {
    users = db
      .prepare("SELECT id, name, email FROM users WHERE name LIKE ? OR email LIKE ? LIMIT 10")
      .all(`%${q}%`, `%${q}%`);
  } else {
    users = db.prepare("SELECT id, name, email FROM users LIMIT 20").all();
  }
  res.json({ users });
});

module.exports = router;
