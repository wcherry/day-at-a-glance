import type { Place } from './settings';
import { fetchSoon } from './server';

export async function findPlaces(server: string, q: string): Promise<Place[]> {
  const response = await fetchSoon(`${server}/api/places?${new URLSearchParams({ q })}`);
  if (!response.ok) throw new Error(`places: ${response.status}`);
  return await response.json() as Place[];
}
