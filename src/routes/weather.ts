import { Router } from "express";
import { weatherData } from "../data/weather";

const router = Router();

router.get("/", (_req, res) => {
  res.json(weatherData);
});

export default router;
