import { Router } from "express";
import { notificationsData } from "../data/notifications";

const router = Router();

router.get("/", (_req, res) => {
  res.json(notificationsData);
});

export default router;
