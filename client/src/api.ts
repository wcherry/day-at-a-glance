import type { Weather, CalendarDay, Task, Alarm, Notification, NewsItem, GalleryItem } from './types';

const BASE = '/api';
export const fetchWeather = (): Promise<Weather> => fetch(`${BASE}/weather`).then(r => r.json());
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
export const fetchNews = (): Promise<NewsItem[]> => fetch(`${BASE}/news`).then(r => r.json());
export const fetchGallery = (): Promise<GalleryItem[]> => fetch(`${BASE}/gallery`).then(r => r.json());
