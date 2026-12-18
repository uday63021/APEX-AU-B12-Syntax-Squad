const path = require("node:path");
const dotenv = require("dotenv");
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.join(__dirname, ".env") });

const express = require("express");
const cors = require("cors");
const fs = require("node:fs");
const { createServer } = require("node:http");
const { attachLiveSocket } = require("./lib/live-socket");

const app = express();
const httpServer = createServer(app);
const port = Number(process.env.PORT || 5000);
const databaseUri = process.env.MONGODB_URI || process.env.DATABASE_URL;
const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
const clientOrigins = (process.env.CLIENT_ORIGINS || `${clientUrl},http://localhost:5174,http://localhost:5050`)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable("x-powered-by");
app.use(cors({ origin: clientOrigins, credentials: true }));
app.use(express.json({ limit: "1mb" }));

const routes = [
  ["post", "/api/auth/register", "api/auth/register/route"],
  ["post", "/api/auth/login", "api/auth/login/route"],
  ["post", "/api/auth/logout", "api/auth/logout/route"],
  ["get", "/api/auth/me", "api/auth/me/route"],
  ["post", "/api/auth/change-password", "api/profile/password/route"],
  ["get", "/api/profile", "api/profile/route"],
  ["patch", "/api/profile", "api/profile/route"],
  ["post", "/api/profile/password", "api/profile/password/route"],
  ["get", "/api/quizzes", "api/quizzes/route"],
  ["post", "/api/quizzes", "api/quizzes/route"],
  ["post", "/api/quizzes/bulk-import", "api/quizzes/bulk-import/route"],
  ["get", "/api/quizzes/:id", "api/quizzes/[id]/route"],
  ["patch", "/api/quizzes/:id", "api/quizzes/[id]/route"],
  ["delete", "/api/quizzes/:id", "api/quizzes/[id]/route"],
  ["post", "/api/quizzes/:id/attempts", "api/quizzes/[id]/attempts/route"],
  ["post", "/api/quizzes/:id/submit", "api/quizzes/[id]/attempts/route"],
  ["get", "/api/student/history", "api/student/history/route"],
  ["get", "/api/student/analysis", "api/student/analysis/route"],
  ["get", "/api/student/custom-quizzes", "api/student/custom-quizzes/route"],
  ["post", "/api/student/custom-quizzes", "api/student/custom-quizzes/route"],
  ["get", "/api/student/bookmarks", "api/student/bookmarks/route"],
  ["post", "/api/student/bookmarks", "api/student/bookmarks/route"],
  ["delete", "/api/student/bookmarks", "api/student/bookmarks/route"],
  ["get", "/api/leaderboards", "api/leaderboards/route"],
  ["get", "/api/community/quizzes", "api/community/quizzes/route"],
  ["get", "/api/quizzes/:id/study", "api/quizzes/[id]/study/route"],
  ["post", "/api/quizzes/:id/clone", "api/quizzes/[id]/clone/route"],
  ["get", "/api/admin/users", "api/admin/users/route"],
  ["patch", "/api/admin/users/:id", "api/admin/users/[id]/route"],
  ["get", "/api/admin/quizzes", "api/admin/quizzes/route"],
  ["patch", "/api/admin/quizzes/:id", "api/admin/quizzes/[id]/route"],
  ["get", "/api/admin/activity", "api/admin/activity/route"],
];

for (const [method, routePath, handlerPath] of routes) {
  const handlers = require(`./routes/${handlerPath}`);
  app[method](routePath, async (request, response, next) => {
    try {
      const headers = new Headers();
      for (const [name, value] of Object.entries(request.headers)) {
        if (typeof value === "string") headers.set(name, value);
      }
      const hasBody = !["GET", "HEAD"].includes(request.method);
      const webRequest = new Request(`${request.protocol}://${request.get("host")}${request.originalUrl}`, {
        method: request.method,
        headers,
        ...(hasBody ? { body: JSON.stringify(request.body ?? {}) } : {}),
      });
      const result = await handlers[request.method](webRequest, { params: Promise.resolve(request.params) });
      response.status(result.status);
      result.headers.forEach((value, name) => response.setHeader(name, value));
      response.send(Buffer.from(await result.arrayBuffer()));
    } catch (error) {
      next(error);
    }
  });
}

app.get("/health", (_request, response) => response.json({ ok: true }));

const clientDist = path.resolve(__dirname, "../client/dist");
const clientIndex = path.join(clientDist, "index.html");

if (fs.existsSync(clientIndex)) {
  app.use(express.static(clientDist));
  app.get("/", (_request, response) => response.sendFile(clientIndex));
  app.get("*", (request, response, next) => {
    if (request.path.startsWith("/api/")) return next();
    return response.sendFile(clientIndex);
  });
} else {
  app.get("/", (_request, response) => response.json({
    ok: true,
    message: "QuickQuiz API is running",
    health: "/health",
    api: "/api/quizzes",
    frontend: "http://localhost:5173",
  }));
}

app.use((error, _request, response, _next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return response.status(400).json({ error: "Request body must be valid JSON." });
  }
  console.error("Express request failed", error);
  response.status(500).json({ error: "An unexpected error occurred." });
});

const io = attachLiveSocket(httpServer);

async function startServer() {
  const prisma = require("./lib/prisma");
  const { connectMongoDB } = require("./models");

  try {
    await prisma.$connect();
    await prisma.$runCommandRaw({ ping: 1 });
    await connectMongoDB(databaseUri);
    const safeDatabaseUri = databaseUri ? databaseUri.replace(/\/[^/?]+(?:\?.*)?$/, "") : "mongodb://localhost:27017/quizwebsite";
    console.log(`Express API listening on port ${port}`);
    console.log(`MongoDB connected: ${safeDatabaseUri}`);
  } catch (error) {
    console.error("Failed to connect to MongoDB:", error.message);
    process.exit(1);
  }

  httpServer.listen(port, "0.0.0.0", () => {
    console.log(`QuickQuiz API and Socket.IO are running at http://localhost:${port}`);
  });
}

startServer();
