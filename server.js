const express = require("express");
const cors = require("cors");
const path = require("path");

const authRoutes = require("./routes/auth");
const projectRoutes = require("./routes/projects");
const taskRoutes = require("./routes/tasks");
const dashboardRoutes = require("./routes/dashboard");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/projects/:projectId/tasks", taskRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Health check
app.get("/api/health", (req, res) => res.json({ status: "ok", timestamp: new Date().toISOString() }));

// Serve React build in production
if (process.env.NODE_ENV === "production") {
  const buildPath = path.join(__dirname, "client", "dist");
  app.use(express.static(buildPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(buildPath, "index.html"));
  });
}

const startServer = (port) => {
  const server = app.listen(port, () => {
    console.log(`🚀 TaskFlow server running on port ${port}`);
    console.log(`   Mode: ${process.env.NODE_ENV || "development"}`);
  });

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE" && process.env.NODE_ENV !== "production") {
      const nextPort = Number(port) + 1;
      console.warn(`⚠️  Port ${port} is already in use. Trying port ${nextPort}...`);
      startServer(nextPort);
      return;
    }

    console.error("❌ Server failed to start:", error.message);
    process.exit(1);
  });
};

startServer(PORT);
