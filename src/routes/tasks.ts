import { Router, Request, Response } from "express";
import { tasks, nextId, Priority } from "../data/tasks";

const router = Router();

// GET /api/tasks
router.get("/", (_req: Request, res: Response) => {
  res.json(tasks);
});

// POST /api/tasks
router.post("/", (req: Request, res: Response) => {
  const { title, due, priority } = req.body as {
    title?: string;
    due?: string;
    priority?: Priority;
  };

  if (!title || typeof title !== "string" || title.trim() === "") {
    res.status(400).json({ error: "title is required" });
    return;
  }

  const newTask = {
    id: nextId(),
    title: title.trim(),
    due: due ?? "",
    priority: priority ?? "normal",
    done: false,
  };

  tasks.push(newTask);
  res.status(201).json(newTask);
});

// PATCH /api/tasks/:id
router.patch("/:id", (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const idx = tasks.findIndex((t) => t.id === id);

  if (idx === -1) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const { done, title, priority, due } = req.body as {
    done?: boolean;
    title?: string;
    priority?: Priority;
    due?: string;
  };

  const task = tasks[idx];

  if (done !== undefined)     task.done     = done;
  if (title !== undefined)    task.title    = title;
  if (priority !== undefined) task.priority = priority;
  if (due !== undefined)      task.due      = due;

  res.json(task);
});

// DELETE /api/tasks/:id
router.delete("/:id", (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const idx = tasks.findIndex((t) => t.id === id);

  if (idx !== -1) {
    tasks.splice(idx, 1);
  }

  res.status(204).send();
});

export default router;
