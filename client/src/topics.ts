/** With `topic` added or taken away. Unchanged if that would leave none or more than `max`. */
export function toggleTopic(chosen: string[], topic: string, max: number): string[] {
  if (!chosen.includes(topic)) return chosen.length < max ? [...chosen, topic] : chosen;
  return chosen.length > 1 ? chosen.filter(t => t !== topic) : chosen;
}

export const topicLabel = (topic: string): string =>
  topic === 'tv' ? 'TV' : topic === 'arts-design' ? 'Arts & design' : topic.charAt(0).toUpperCase() + topic.slice(1);
