import { Router, Request, Response } from "express";
import { US_STATES } from "../data/states";
import { asyncHandler } from "../middleware/errors";

interface Place { name: string; admin1?: string; latitude: number; longitude: number }

const router = Router();

// Finds a US city, for devices that can't tell where they are. US only, as the forecast is.
router.get("/", asyncHandler(async (req: Request, res: Response) => {
  // "Portland, ME": the search takes the city alone, and the state picks among its results.
  const [name, state] = String(req.query.q ?? "").split(",").map(s => s.trim());
  if (name.length < 2) { res.status(400).json({ error: "q must name a city" }); return; }
  const params = new URLSearchParams({ name, countryCode: "US", count: state ? "50" : "6", language: "en", format: "json" });
  const upstream = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
  if (!upstream.ok) throw new Error(`Geocoding failed: ${upstream.status}`);
  const { results = [] } = await upstream.json() as { results?: Place[] };
  const wanted = state && (US_STATES[state.toUpperCase()] ?? state).toLowerCase();
  res.json(results
    .filter(r => !wanted || r.admin1?.toLowerCase() === wanted)
    .slice(0, 6)
    .map(r => ({
      name: r.admin1 ? `${r.name}, ${r.admin1}` : r.name,
      // The National Weather Service accepts at most four decimals.
      lat: Number(r.latitude.toFixed(4)),
      lon: Number(r.longitude.toFixed(4)),
    })));
}));

export default router;
