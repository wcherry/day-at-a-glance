import type { Weather, CalendarDay, Task, Alarm, Notification, NewsItem, GalleryItem } from './types';

const BASE = '/api';
const AUTH_TOKEN_KEY = 'authToken';
const AUTH_USER_KEY = 'authenticatedUser';

export interface AuthUser {
  id: string;
  email: string;
  is_admin: boolean;
}

export interface AuthResult {
  token: string;
  user: AuthUser;
}

export function getAuthToken(): string | null {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function getAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function clearAuth() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
}

export async function login(email: string, password: string): Promise<AuthResult> {
  const res = await fetch('https://www.getneutrino.app/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { message?: string }).message ?? 'Invalid email or password');
  }
  const data = await res.json();
  // Store token — support both { token } and { access_token } shapes
  const token: string = data.token ?? data.access_token ?? data.access ?? '';
  const user: AuthUser = data.user ?? { id: data.sub ?? '', email, is_admin: false };
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  return { token, user };
}
// ── Neutrino task service (http://localhost:8882) ────────────────────────────

const TASKS_BASE = 'https://www.getneutrino.app/api/v1';

interface NeutrinoTaskResponse {
  id: string;
  title: string;
  done: boolean;
  dueDate: string | null;
  notes: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

interface NeutrinoTaskListResponse {
  id: string;
  name: string;
  color: string | null;
  createdAt: string;
  updatedAt: string;
}

function neutrinoHeaders(): HeadersInit {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function derivePriority(dueDate: string | null): Task['priority'] {
  if (!dueDate) return 'normal';
  const due = new Date(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  if (due < today) return 'overdue';
  if (due.getTime() === today.getTime()) return 'important';
  return 'normal';
}

function formatDue(dueDate: string | null): string {
  if (!dueDate) return '';
  const d = new Date(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  const diff = (d.getTime() - today.getTime()) / 86_400_000;
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function mapNeutrinoTask(t: NeutrinoTaskResponse): Task {
  return {
    id: t.id,
    title: t.title,
    done: t.done,
    due: formatDue(t.dueDate),
    priority: derivePriority(t.dueDate),
  };
}

export async function neutrinoFetchTasks(listId?: string): Promise<Task[]> {
  const url = listId
    ? `${TASKS_BASE}/tasks?listId=${encodeURIComponent(listId)}`
    : `${TASKS_BASE}/tasks`;
  const res = await fetch(url, { headers: neutrinoHeaders() });
  if (!res.ok) throw new Error(`Tasks fetch failed: ${res.status}`);
  const data: { tasks: NeutrinoTaskResponse[] } = await res.json();
  return data.tasks.map(mapNeutrinoTask);
}

export async function neutrinoCreateTask(title: string, dueDate?: string): Promise<Task> {
  const res = await fetch(`${TASKS_BASE}/tasks`, {
    method: 'POST',
    headers: neutrinoHeaders(),
    body: JSON.stringify({ title, dueDate: dueDate ?? null }),
  });
  if (!res.ok) throw new Error(`Create task failed: ${res.status}`);
  const data: NeutrinoTaskResponse = await res.json();
  return mapNeutrinoTask(data);
}

export async function neutrinoUpdateTask(id: string, patch: { done?: boolean; title?: string; dueDate?: string | null }): Promise<Task> {
  const res = await fetch(`${TASKS_BASE}/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: neutrinoHeaders(),
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(`Update task failed: ${res.status}`);
  const data: NeutrinoTaskResponse = await res.json();
  return mapNeutrinoTask(data);
}

export async function neutrinoDeleteTask(id: string): Promise<void> {
  const res = await fetch(`${TASKS_BASE}/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: neutrinoHeaders(),
  });
  if (!res.ok && res.status !== 404) throw new Error(`Delete task failed: ${res.status}`);
}

export async function neutrinoFetchTaskLists(): Promise<NeutrinoTaskListResponse[]> {
  const res = await fetch(`${TASKS_BASE}/task-lists`, { headers: neutrinoHeaders() });
  if (!res.ok) throw new Error(`Task lists fetch failed: ${res.status}`);
  const data: { taskLists: NeutrinoTaskListResponse[] } = await res.json();
  return data.taskLists;
}

// ─────────────────────────────────────────────────────────────────────────────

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
