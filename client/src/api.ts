import type { Weather, CalendarDay, Task, Alarm, Notification, NewsItem, GalleryItem } from './types';

const BASE = '/api';
const AUTH_TOKEN_KEY = 'authToken';
const AUTH_USER_KEY = 'authenticatedUser';
const REFRESH_TOKEN_KEY = 'refreshToken';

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
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function login(email: string, password: string): Promise<AuthResult> {
  console.log(`Login: ${email}`);
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (res.status >= 500) throw new Error('Sign-in is temporarily unavailable. Please try again shortly.');
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { message?: string }).message ?? 'Invalid email or password');
  }
  const data = await res.json() as { token: string; refresh_token: string; user?: AuthUser };
  const token = data.token ?? '';
  const refreshToken = data.refresh_token ?? '';
  const user: AuthUser = data.user ?? { id: '', email, is_admin: false };
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  return { token, user };
}

let sessionExpiredListener: (() => void) | null = null;

// Registers the callback run when the session can no longer be refreshed.
export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListener = listener;
  return () => { if (sessionExpiredListener === listener) sessionExpiredListener = null; };
}

function expireSession(): never {
  clearAuth();
  sessionExpiredListener?.();
  throw new Error('Session expired');
}

async function refreshAccessToken(): Promise<void> {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) expireSession();
  const res = await fetch(`${BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  // The user logged out (or in again) while this was in flight; leave that session alone.
  if (localStorage.getItem(REFRESH_TOKEN_KEY) !== refreshToken) throw new Error('Session changed');
  // Only a rejected token ends the session; an outage (5xx) or rate limit should not log the user out.
  if ([400, 401, 403].includes(res.status)) expireSession();
  const data = await readJson<{ token: string; refresh_token: string }>(res);
  if (localStorage.getItem(REFRESH_TOKEN_KEY) !== refreshToken) throw new Error('Session changed');
  if (!data.token) expireSession();
  localStorage.setItem(AUTH_TOKEN_KEY, data.token);
  if (data.refresh_token) localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh_token);
}

// Widgets load in parallel, so share one refresh: a second attempt with an
// already-rotated refresh token could be rejected and end a valid session.
let pendingRefresh: Promise<void> | null = null;

function refreshOnce(): Promise<void> {
  pendingRefresh ??= refreshAccessToken().finally(() => { pendingRefresh = null; });
  return pendingRefresh;
}

async function readJson<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json() as Promise<T>;
}

async function fetchWithAuth(url: string, init: RequestInit = {}): Promise<Response> {
  const attempt = () => fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), ...authHeaders() } });
  const tokenUsed = getAuthToken();
  const res = await attempt();
  if (res.status !== 401) return res;
  // Another request may have refreshed the token while this one was in flight.
  if (getAuthToken() === tokenUsed) await refreshOnce();
  return attempt();
}

const TZ = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);

export const fetchWeather = (lat?: number, lon?: number): Promise<Weather> => {
  const params = new URLSearchParams({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
  if (lat != null && lon != null) { params.set("lat", String(lat)); params.set("lon", String(lon)); }
  return fetch(`${BASE}/weather?${params}`).then(r => readJson<Weather>(r));
};

export const fetchCalendar = (): Promise<CalendarDay[]> =>
  fetchWithAuth(`${BASE}/calendar?tz=${TZ}`).then(r => readJson<CalendarDay[]>(r));

export const fetchTasks = (listId?: string): Promise<Task[]> => {
  const url = listId
    ? `${BASE}/tasks?tz=${TZ}&listId=${encodeURIComponent(listId)}`
    : `${BASE}/tasks?tz=${TZ}`;
  return fetchWithAuth(url).then(r => readJson<Task[]>(r));
};

export const createTask = (title: string, dueDate?: string): Promise<Task> =>
  fetchWithAuth(`${BASE}/tasks?tz=${TZ}`, {
    method: 'POST',
    body: JSON.stringify({ title, dueDate: dueDate ?? null }),
  }).then(r => readJson<Task>(r));

export const updateTask = (id: string, patch: { done?: boolean; title?: string; dueDate?: string | null }): Promise<Task> =>
  fetchWithAuth(`${BASE}/tasks/${encodeURIComponent(id)}?tz=${TZ}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  }).then(r => readJson<Task>(r));

export const deleteTask = (id: string): Promise<void> =>
  fetchWithAuth(`${BASE}/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' })
    .then(res => {
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    });

export const fetchAlarms = (): Promise<Alarm[]> => fetch(`${BASE}/alarms`).then(r => readJson<Alarm[]>(r));
export const fetchNotifications = (): Promise<Notification[]> => fetch(`${BASE}/notifications`).then(r => readJson<Notification[]>(r));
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
  fetch(`${BASE}/news/${encodeURIComponent(uuid)}`).then(r => readJson<{ data: NewsDetails }>(r)).then(d => d.data);

export const fetchGallery = (): Promise<GalleryItem[]> => fetch(`${BASE}/gallery`).then(r => readJson<GalleryItem[]>(r));
