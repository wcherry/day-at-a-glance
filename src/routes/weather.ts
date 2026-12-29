import { Router, Request, Response } from "express";
import { DAY_MS, HOUR_MS, toWall } from "../lib/time";
import { alertsFrom, type WeatherAlert } from "../lib/weatherAlerts";

const router = Router();
// The National Weather Service likes to know whom to contact. That is for whoever runs this server to give.
const UA = `day-at-a-glance/1.0${process.env.NWS_CONTACT ? ` (${process.env.NWS_CONTACT})` : ""}`;

function mapCondition(shortForecast: string): string {
  const f = shortForecast.toLowerCase();
  if (f.includes("thunder")) return "rain";
  // Before rain, for "Snow Showers" and "Rain And Snow".
  if (/snow|sleet|flurries|blizzard|\bice\b/.test(f)) return "snow";
  if (f.includes("rain") || f.includes("drizzle")) return "rain";
  if (f.includes("shower")) return "showers";
  if (f.includes("fog") || f.includes("haze") || f.includes("smoke")) return "cloudy";
  if (f.includes("mostly cloudy") || f.includes("overcast")) return "cloudy";
  if (f.includes("partly") || f.includes("partly sunny")) return "partly";
  if (f.includes("cloud")) return "cloudy";
  if (f.includes("sunny") || f.includes("clear") || f.includes("fair")) return "sunny";
  return "clear";
}

function parseWindMph(windSpeed: string): number {
  const m = windSpeed.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

function feelsLike(tempF: number, humidity: number, windMph: number): number {
  if (tempF >= 80 && humidity >= 40) {
    const hi =
      -42.379 +
      2.04901523 * tempF +
      10.14333127 * humidity -
      0.22475541 * tempF * humidity -
      0.00683783 * tempF * tempF -
      0.05481717 * humidity * humidity +
      0.00122874 * tempF * tempF * humidity +
      0.00085282 * tempF * humidity * humidity -
      0.00000199 * tempF * tempF * humidity * humidity;
    return Math.round(hi);
  }
  if (tempF <= 50 && windMph > 3) {
    const wc =
      35.74 +
      0.6215 * tempF -
      35.75 * Math.pow(windMph, 0.16) +
      0.4275 * tempF * Math.pow(windMph, 0.16);
    return Math.round(wc);
  }
  return tempF;
}

class NoForecast extends Error {}

async function noaaFetch(url: string, signal?: AbortSignal) {
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal });
  // How NOAA answers for places it doesn't cover.
  if (res.status === 404) throw new NoForecast(`NOAA ${url} → 404`);
  if (!res.ok) throw new Error(`NOAA ${url} → ${res.status}`);
  return res.json() as Promise<any>;
}

/** Null if they can't be had, which is no reason to hold back the forecast. */
async function alertsAt(lat: string, lon: string): Promise<WeatherAlert[] | null> {
  try {
    const { features } = await noaaFetch(`https://api.weather.gov/alerts/active?status=actual&point=${lat},${lon}`, AbortSignal.timeout(8000));
    return alertsFrom(features);
  } catch (err) {
    console.error("NOAA alerts error:", err);
    return null;
  }
}

/** Decimal hours on the caller's clock, as the calendar's are. Null where the sun doesn't rise or set. */
function clockHours(time: unknown, tz: string): number | null {
  const at = typeof time === "string" ? Date.parse(time) : NaN;
  return Number.isNaN(at) ? null : (Math.floor(toWall(at, tz) / 60_000) * 60_000 % DAY_MS) / HOUR_MS;
}

router.get("/", async (req: Request, res: Response) => {
  const { lat, lon, tz } = req.query as Record<string, string | undefined>;
  const timezone = tz && (() => { try { Intl.DateTimeFormat(undefined, { timeZone: tz }); return tz; } catch { return "UTC"; } })() || "UTC";

  const within = (value: string | undefined, limit: number) => !!value && Math.abs(Number(value)) <= limit;
  if (!within(lat, 90) || !within(lon, 180)) {
    return res.status(400).json({ error: "lat and lon must name a place" });
  }

  try {
    const points = await noaaFetch(`https://api.weather.gov/points/${lat},${lon}`);
    const { forecast: forecastUrl, forecastHourly: hourlyUrl, relativeLocation, astronomicalData: sun } = points.properties;
    const location = `${relativeLocation.properties.city}, ${relativeLocation.properties.state}`;

    const [forecastData, hourlyData, alerts] = await Promise.all([
      noaaFetch(forecastUrl),
      noaaFetch(hourlyUrl),
      alertsAt(lat!, lon!),
    ]);

    const hourlyPeriods: any[] = hourlyData.properties.periods;
    const forecastPeriods: any[] = forecastData.properties.periods;

    // Current conditions
    const nowPeriod = hourlyPeriods[0];
    const nowF: number = nowPeriod.temperature;
    const condition = mapCondition(nowPeriod.shortForecast);
    const humidity: number = nowPeriod.relativeHumidity?.value ?? 50;
    const wind = parseWindMph(nowPeriod.windSpeed);

    // High/low from today's hourly (next 24 h)
    const temps24h = hourlyPeriods.slice(0, 24).map((p: any) => p.temperature as number);
    const highF = Math.max(...temps24h);
    const lowF = Math.min(...temps24h);

    // Hourly strip — next 16 hours
    const hourly = hourlyPeriods.slice(0, 16).map((p: any) => ({
      h: parseInt(new Intl.DateTimeFormat("en-US", { timeZone: timezone, hour: "2-digit", hour12: false }).format(new Date(p.startTime))) % 24,
      f: p.temperature as number,
      cond: mapCondition(p.shortForecast),
      pop: (p.probabilityOfPrecipitation?.value as number) ?? 0,
    }));

    // 3-day: pair up day/night periods from 7-day forecast
    const pairs: Array<{ day: any; night: any }> = [];
    for (let i = 0; i < forecastPeriods.length - 1; i++) {
      if (forecastPeriods[i].isDaytime && !forecastPeriods[i + 1].isDaytime) {
        pairs.push({ day: forecastPeriods[i], night: forecastPeriods[i + 1] });
        i++;
      }
    }
    // Skip "Today" or "This Afternoon" (partial current day)
    const isPartial = (name: string) =>
      /today|this (morning|afternoon|evening)/i.test(name);
    const futurePairs = pairs.filter(({ day }) => !isPartial(day.name)).slice(0, 3);

    const threeDay = futurePairs.map(({ day, night }) => ({
      day: new Date(day.startTime).toLocaleDateString("en-US", { weekday: "short", timeZone: timezone }),
      highF: day.temperature as number,
      lowF: night.temperature as number,
      cond: mapCondition(day.shortForecast),
    }));

    res.json({
      nowF,
      highF,
      lowF,
      condition,
      feelsLikeF: feelsLike(nowF, humidity, wind),
      humidity,
      wind,
      location,
      hourly,
      threeDay,
      sunrise: clockHours(sun?.sunrise, timezone),
      sunset: clockHours(sun?.sunset, timezone),
      alerts,
    });
  } catch (err) {
    if (err instanceof NoForecast) return res.status(404).json({ error: "No forecast for this place" });
    console.error("NOAA fetch error:", err);
    res.status(502).json({ error: "Weather service unavailable" });
  }
});

export default router;
