import express from "express";
import cors from "cors";

import weatherRouter       from "./routes/weather";
import calendarRouter      from "./routes/calendar";
import tasksRouter         from "./routes/tasks";
import alarmsRouter        from "./routes/alarms";
import notificationsRouter from "./routes/notifications";
import newsRouter          from "./routes/news";
import galleryRouter       from "./routes/gallery";

const app = express();
const PORT = process.env.PORT ?? 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, ts: new Date().toISOString() });
});

// Routes
app.use("/api/weather",       weatherRouter);
app.use("/api/calendar",      calendarRouter);
app.use("/api/tasks",         tasksRouter);
app.use("/api/alarms",        alarmsRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/news",          newsRouter);
app.use("/api/gallery",       galleryRouter);

// 404 fallback
app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Only start the server when run directly (not when imported by tests)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

export { app };
