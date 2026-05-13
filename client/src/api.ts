import type { Weather, CalendarDay, Task, Alarm, Notification, NewsItem, GalleryItem } from './types';

const BASE = '/api';
export const fetchWeather = (lat?: number, lon?: number): Promise<Weather> => {
  const url = lat != null && lon != null
    ? `${BASE}/weather?lat=${lat}&lon=${lon}`
    : `${BASE}/weather`;
  return fetch(url).then(r => r.json());
};
export const fetchCalendar = (): Promise<CalendarDay[]> => fetch(`${BASE}/calendar`).then(r => r.json());
export const fetchTasks = (): Promise<Task[]> => fetch(`${BASE}/tasks`).then(r => r.json());
export const createTask = (title: string, due = 'Today', priority: Task['priority'] = 'normal'): Promise<Task> =>
  fetch(`${BASE}/tasks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, due, priority }) }).then(r => r.json());
export const updateTask = (id: number, patch: Partial<Task>): Promise<Task> =>
  fetch(`${BASE}/tasks/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }).then(r => r.json());
export const deleteTask = (id: number): Promise<void> =>
  fetch(`${BASE}/tasks/${id}`, { method: 'DELETE' }).then(() => undefined);
export const fetchAlarms = (): Promise<Alarm[]> => fetch(`${BASE}/alarms`).then(r => r.json());
export const fetchNotifications = (): Promise<Notification[]> => fetch(`${BASE}/notifications`).then(r => r.json());
export const fetchNews = (): Promise<NewsItem[]> =>
  fetch(`${BASE}/news`).then(r => {
    if (!r.ok) throw new Error(`News fetch failed: ${r.status}`);
    return r.json();
  });
export interface NewsDetails {
  uuid: string;
  title: string;
  thumbnail: string | null;
  publisher: string | null;
  authors: string[];
  topics: string[];
  countries: string[];
  languages: string[];
  published_at: string;
  original_url: string | null;
  incipit: string | null;
  body: string | null;
}
export const fetchNewsDetails = (uuid: string): Promise<NewsDetails> =>
  fetch(`${BASE}/news/${encodeURIComponent(uuid)}`).then(r => r.json().then(data => data.data));

export const fetchGallery = (): Promise<GalleryItem[]> => fetch(`${BASE}/gallery`).then(r => r.json());
