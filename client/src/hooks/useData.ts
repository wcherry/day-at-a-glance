import { useState, useEffect, useRef } from 'react';
import {
  Explained, fetchWeather, fetchCalendar, fetchNews, fetchNewsTopics, fetchGallery,
  fetchTasks, createTask, updateTask, deleteTask, reorderTasks,
  type NewsTopics,
} from '../api';
import { endPosition, moveTask, type Drop } from '../tasks';
import type { NewsItem, GalleryItem, Place } from '../types';
import { useNow, usePolled } from './usePolled';

const REFRESH_INTERVAL = 10 * 60 * 1000;

// Keep showing the last good data when a background refresh fails.
const logFailure = (what: string) => (err: unknown) => console.error(`Failed to load ${what}`, err);

// Kept for when the browser can't tell again.
let lastPlace: { lat: number; lon: number } | null = null;

function whereAmI(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    const unknown = (denied: boolean) => {
      if (lastPlace) resolve(lastPlace);
      else reject(new Explained(denied
        ? 'Weather needs to know where you are. Allow this site to use your location, or choose a city.'
        : 'Your browser couldn’t tell where you are. Trying again shortly, or choose a city.'));
    };
    if (!navigator.geolocation) { unknown(false); return; }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve(lastPlace = { lat: coords.latitude, lon: coords.longitude }),
      e => unknown(e.code === e.PERMISSION_DENIED),
      { timeout: 8000 },
    );
  });
}

/** For the city chosen, or where the browser says it is. */
export const useWeather = (place: Place | null) => usePolled(
  async () => { const { lat, lon } = place ?? await whereAmI(); return fetchWeather(lat, lon); },
  place ? `${place.lat},${place.lon}` : '',
);

// Both are about days, so they are loaded again when a new one starts.
export const useCalendar = () => usePolled(fetchCalendar, useNow().toDateString());

export function useTasks() {
  const loaded = usePolled(() => fetchTasks(), useNow().toDateString());
  const { data, set, reload } = loaded;
  const saves = useRef(0), queue = useRef<Promise<void>>(Promise.resolve());

  const toggle = async (id: string, done: boolean) => {
    const mark = (value: boolean) => set(all => all.map(t => t.id === id ? { ...t, done: value } : t));
    mark(done);
    try {
      await updateTask(id, { done });
    } catch (err) {
      console.error('Failed to update task', err);
      mark(!done);
    }
  };

  const add = async (title: string) => {
    const task = await createTask(title, endPosition(data ?? []));
    if (data === null) reload();
    else set(all => [...all, task]);
    return task;
  };

  const remove = async (id: string) => {
    const index = data?.findIndex(t => t.id === id) ?? -1;
    const removed = data?.[index];
    set(all => all.filter(t => t.id !== id));
    try {
      await deleteTask(id);
    } catch (err) {
      console.error('Failed to delete task', err);
      if (!removed) return;
      set(all => all.some(t => t.id === id) ? all : [...all.slice(0, index), removed, ...all.slice(index)]);
    }
  };

  const move = (id: string, to: Drop) => {
    if (!data) return;
    const next = moveTask(data, id, to);
    if (next === data) return;
    set(() => next);
    const mine = ++saves.current;
    // One at a time, so the last order chosen is the last one saved.
    queue.current = queue.current.then(() => reorderTasks(next.map(t => t.id))).catch(err => {
      console.error('Failed to save the order of tasks', err);
      // Back to the order the server has.
      if (mine === saves.current) reload();
    });
  };

  return { loaded, toggle, add, remove, move };
}

/** The topics there are. Null until loaded. */
export function useNewsTopics() {
  const [data, setData] = useState<NewsTopics | null>(null);
  useEffect(() => {
    const load = () => fetchNewsTopics().then(setData).catch(logFailure('news topics'));
    load();
    const id = setInterval(load, REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, []);
  return data;
}

/** Waits while `ready` is false, for the user's topics to be known. */
export function useNews(topics: string[] | undefined, ready: boolean) {
  const key = topics?.join(',');
  const [data, setData] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(false);
    if (!ready) return;
    let live = true;
    fetchNews(key?.split(','))
      .then(d => { if (live) { setData(d); setLoading(false); } })
      .catch(() => { if (live) { setError(true); setLoading(false); } });
    return () => { live = false; };
  }, [tick, key, ready]);

  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, []);

  const refresh = () => setTick(t => t + 1);

  return { data, loading, error, refresh };
}

export function useGallery() {
  const [data, setData] = useState<GalleryItem[]>([]);
  useEffect(() => {
    const load = () => fetchGallery().then(setData).catch(logFailure('gallery'));
    load();
    const id = setInterval(load, REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, []);
  return data;
}
