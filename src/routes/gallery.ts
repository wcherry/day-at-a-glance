import { Router } from "express";
import { galleryData } from "../data/gallery";

const router = Router();

router.get("/", (_req, res) => {
  res.json(galleryData);
});

export default router;
