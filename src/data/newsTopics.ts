// What FreeNewsAPI's /v1/topics lists for the US, less its internal "custom_search".
export const NEWS_TOPICS: readonly string[] = [
  "arts-design", "baseball", "basketball", "beauty", "business", "celebrities", "combat sports", "cricket",
  "cycling", "digital currencies", "economy", "education", "energy", "entertainment", "environment", "fashion",
  "finance", "food", "football", "gadgets", "gaming", "geology", "golf", "health", "higher education", "hockey",
  "home", "internet security", "jobs", "medicine", "mental health", "mobile", "motor sports", "movies", "music",
  "neuroscience", "nutrition", "online education", "outdoors", "paleontology", "personal finance", "physics",
  "politics", "public health", "robotics", "rugby", "science", "shopping", "soccer", "social sciences", "space",
  "sports", "sports betting", "technology", "tennis", "theater", "travel", "tv", "vehicles", "virtual reality",
  "water sports", "wildlife", "world",
];

export const DEFAULT_NEWS_TOPICS: readonly string[] = ["personal finance"];

// Each topic is its own request to the news service, which allows two a second.
export const MAX_NEWS_TOPICS = 5;

/** Whether `value` is a choice of topics a user may save. */
export const isTopicChoice = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length >= 1 && value.length <= MAX_NEWS_TOPICS
  && value.every((t, i) => NEWS_TOPICS.includes(t) && value.indexOf(t) === i);
