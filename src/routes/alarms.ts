import { Router } from "express";
import { alarmsData } from "../data/alarms";

const router = Router();

router.get("/", (_req, res) => {
  res.json(alarmsData);
});

export default router;
