import { Router } from "express";
import { calendarData } from "../data/calendar";

const router = Router();

router.get("/", (_req, res) => {
  res.json(calendarData);
});

export default router;
