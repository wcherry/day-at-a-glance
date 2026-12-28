import express from "express";
import cors from "cors";
import path from "path";

import { errorHandler }     from "./middleware/errors";

import authRouter          from "./routes/auth";
import weatherRouter       from "./routes/weather";
import calendarRouter      from "./routes/calendar";
import tasksRouter         from "./routes/tasks";
import alarmsRouter        from "./routes/alarms";
import notificationsRouter from "./routes/notifications";
import newsRouter          from "./routes/news";
import galleryRouter       from "./routes/gallery";
import settingsRouter      from "./routes/settings";
import quotesRouter        from "./routes/quotes";
import placesRouter        from "./routes/places";
import tvRouter            from "./routes/tv";

const app = express();
const PORT = process.env.PORT ?? 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, ts: new Date().toISOString() });
});

// Routes
app.use("/api/auth",          authRouter);
app.use("/api/weather",       weatherRouter);
app.use("/api/calendar",      calendarRouter);
app.use("/api/tasks",         tasksRouter);
app.use("/api/alarms",        alarmsRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/news",          newsRouter);
app.use("/api/gallery",       galleryRouter);
app.use("/api/settings",      settingsRouter);
app.use("/api/quotes",        quotesRouter);
app.use("/api/places",        placesRouter);
app.use("/api/tv",            tvRouter);

// Unmatched /api/* routes get a JSON 404 so the SPA fallback doesn't eat them.
app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));

app.use("/api", errorHandler);

// Serve the Vite-built frontend at '/'.
// In dev the client/dist directory won't exist, so express.static is a no-op
// and the Vite dev server (port 5173) handles the frontend instead.
const clientDir = path.join(__dirname, "..", "client", "dist");
app.use(express.static(clientDir));
app.get("*", (_req, res) => res.sendFile(path.join(clientDir, "index.html")));

// Only start the server when run directly (not when imported by tests)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

export { app };
