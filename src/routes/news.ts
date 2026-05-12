import { Router } from "express";
import { newsData } from "../data/news";

const router = Router();

router.get("/", (_req, res) => {
  res.json(newsData);
});

export default router;
