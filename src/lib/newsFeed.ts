// Stories by topic from FreeNewsAPI. It takes one topic per request, two requests a second and 5,000
// a day, so each topic is fetched on its own and shared by everyone who follows it.

export const FRESH_MS = 15 * 60_000;
const SPACING_MS = 600;
const TRIES = 3;
const TIMEOUT_MS = 10_000;

export interface Article {
  uuid?: string;
  title: string;
  publisher?: string;
  published_at: string;
  original_url?: string;
}
export interface Story { topic: string; article: Article }

interface Entry { articles: Article[] | null; at: number; pending: Promise<Article[]> | null }
const cache = new Map<string, Entry>();

let nextSlot = 0;
async function turn(): Promise<void> {
  const now = Date.now(), at = Math.max(now, nextSlot);
  nextSlot = at + SPACING_MS;
  if (at > now) await new Promise(resolve => setTimeout(resolve, at - now));
}

/** How long a 429 asks for, within reason. */
async function retryAfter(res: globalThis.Response): Promise<number> {
  const body = await res.json().catch(() => null) as { retry_after_ms?: unknown } | null;
  const ms = Number(body?.retry_after_ms);
  return ms > 0 ? Math.min(ms, 2000) : 1000;
}

async function fetchTopic(topic: string, apiKey: string, tries = TRIES): Promise<Article[]> {
  await turn();
  const params = new URLSearchParams({ language: "en", country: "us", topic });
  const res = await fetch(`https://api.freenewsapi.io/v1/news?${params}`, {
    headers: { "x-api-key": apiKey }, signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // Close to the limit it can refuse even spaced requests, so hold everyone back and ask again.
  if (res.status === 429 && tries > 1) {
    nextSlot = Math.max(nextSlot, Date.now() + await retryAfter(res));
    return fetchTopic(topic, apiKey, tries - 1);
  }
  if (!res.ok) throw new Error(`FreeNewsAPI returned ${res.status}: ${await res.text().catch(() => "(unreadable)")}`);
  return ((await res.json()) as { data?: Article[] }).data ?? [];
}

/** A topic's stories, at most FRESH_MS old unless the service is failing, when the last ones stand in. */
async function topicStories(topic: string, apiKey: string): Promise<Article[]> {
  let entry = cache.get(topic);
  if (!entry) cache.set(topic, entry = { articles: null, at: 0, pending: null });
  if (entry.articles && Date.now() - entry.at < FRESH_MS) return entry.articles;
  const mine = entry;
  mine.pending ??= fetchTopic(topic, apiKey)
    .then(articles => { mine.articles = articles; mine.at = Date.now(); return articles; })
    .finally(() => { mine.pending = null; });
  try {
    return await mine.pending;
  } catch (err) {
    console.error(`[news] could not load "${topic}":`, err);
    if (mine.articles) return mine.articles;
    throw err;
  }
}

/** Takes from each topic in turn, so a busy one can't crowd out the rest, then puts the newest first. */
export function mix(byTopic: Story[][], limit: number): Story[] {
  const seen = new Set<string>(), picked: Story[] = [];
  const longest = Math.max(0, ...byTopic.map(stories => stories.length));
  for (let i = 0; i < longest; i++) {
    for (const stories of byTopic) {
      const story = stories[i];
      if (!story || picked.length >= limit) continue;
      const id = story.article.uuid || story.article.original_url || story.article.title;
      if (seen.has(id)) continue;
      seen.add(id);
      picked.push(story);
    }
  }
  return picked.sort((a, b) => Date.parse(b.article.published_at) - Date.parse(a.article.published_at));
}

/** Throws only when no topic could be loaded. */
export async function newsFor(topics: readonly string[], apiKey: string, limit: number): Promise<Story[]> {
  const results = await Promise.allSettled(topics.map(async topic =>
    (await topicStories(topic, apiKey)).map(article => ({ topic, article }))));
  const loaded = results.flatMap(r => (r.status === "fulfilled" ? [r.value] : []));
  if (!loaded.length) throw new Error("No topic could be loaded");
  return mix(loaded, limit);
}
