import { Router } from "express";
import { DEFAULT_NEWS_TOPICS, MAX_NEWS_TOPICS, NEWS_TOPICS, isTopicChoice } from "../data/newsTopics";
import { detailsOf, knownThumbnail, newsFor } from "../lib/newsFeed";

const router = Router();
const NEWS_API_KEY = process.env.NEWS_API_KEY || "";
const MAX_STORIES = 20;

function relativeTime(published_at: string): string {
  const diffMs = Date.now() - new Date(published_at).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

// What there is to choose from.
router.get("/topics", (_req, res) => {
  res.json({ topics: NEWS_TOPICS, max: MAX_NEWS_TOPICS });
});

// ?topics=science,space. Without it, the default.
router.get("/", async (req, res) => {
  const topics = req.query.topics === undefined ? DEFAULT_NEWS_TOPICS : String(req.query.topics).split(",");
  if (!isTopicChoice(topics)) {
    return res.status(400).json({ error: `topics must be 1 to ${MAX_NEWS_TOPICS} of those listed by /api/news/topics` });
  }
  if (!NEWS_API_KEY) {
    return res.status(503).json({ error: "NEWS_API_KEY not configured" });
  }

  try {
    const stories = await newsFor(topics, NEWS_API_KEY, MAX_STORIES);
    res.json(stories.map(({ topic, article }, i) => ({
      id: i + 1,
      src: article.publisher || "Unknown",
      time: relativeTime(article.published_at),
      category: topic,
      title: article.title,
      published_at: article.published_at,
      url: article.original_url,
      uuid: article.uuid || "",
      // Left out while unknown; the client then asks for the details.
      thumbnail: knownThumbnail(article.uuid),
    })));
  } catch {
    // newsFor has logged why.
    res.status(502).json({ error: "Failed to reach news service" });
  }
});

router.get("/:uuid", async (req, res) => {
  if (!NEWS_API_KEY) {
    return res.status(404).json({ error: "No API key configured" });
  }
  if (!/^[\w-]{1,64}$/.test(req.params.uuid)) {
    return res.status(400).json({ error: "Not a story's id" });
  }

  try {
    res.json({ data: await detailsOf(req.params.uuid, NEWS_API_KEY) });
  } catch (err) {
    console.error("[news] could not load details:", err);
    res.status(502).json({ error: "Failed to fetch article details" });
  }
});

export default router;
