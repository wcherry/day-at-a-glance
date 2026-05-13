import { Router } from "express";

const router = Router();
const NEWS_API_KEY = process.env.NEWS_API_KEY || "";
// const topics = ["finance", "gadgets"]; // "health", "personal finance", "physics", "politics", "science", "space", "world"];
const topics = ["personal finance"];

function relativeTime(published_at: string): string {
  const diffMs = Date.now() - new Date(published_at).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

router.get("/", async (_req, res) => {
  if (!NEWS_API_KEY) {
    return res.status(503).json({ error: "NEWS_API_KEY not configured" });
  }

  const url = new URL("https://api.freenewsapi.io/v1/news");
  url.searchParams.set("language", "en");
  url.searchParams.set("country", "us");
  url.searchParams.append("topic", topics.join(","));

  try {
    const response = await fetch(url.toString(), { headers: { "x-api-key": NEWS_API_KEY } });

    if (!response.ok) {
      const body = await response.text().catch(() => "(unreadable)");
      console.error("[news] FreeNewsAPI non-ok response", {
        status: response.status,
        statusText: response.statusText,
        url: url.toString(),
        responseBody: body,
      });
      return res.status(502).json({ error: `FreeNewsAPI returned ${response.status}` });
    }

    const json = (await response.json()) as any;
    const articles: any[] = json.data || [];

    const items = articles.slice(0, 20).map((article: any, i: number) => ({
      id: i + 1,
      src: article.publisher || "Unknown",
      time: relativeTime(article.published_at),
      category: article.topics?.[0] || "News",
      title: article.title,
      published_at: article.published_at,
      url: article.original_url,
      uuid: article.uuid || "",
    }));

    res.json(items);
  } catch (err) {
    console.error("[news] FreeNewsAPI fetch failed", {
      url: url.toString(),
      topics,
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    res.status(502).json({ error: "Failed to reach news service" });
  }
});

router.get("/:uuid", async (req, res) => {
  if (!NEWS_API_KEY) {
    return res.status(404).json({ error: "No API key configured" });
  }

  try {
    const response = await fetch(
      `https://api.freenewsapi.io/v1/details?uuid=${encodeURIComponent(req.params.uuid)}`,
      { headers: { "x-api-key": NEWS_API_KEY } },
    );
    if (!response.ok) throw new Error(`FreeNewsAPI details → ${response.status}`);
    const json = await response.json();

    res.json(json);
  } catch (err) {
    console.error("FreeNewsAPI details error:", err);
    res.status(500).json({ error: "Failed to fetch article details" });
  }
});

export default router;
