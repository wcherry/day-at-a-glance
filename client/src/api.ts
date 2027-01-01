import type { Weather, Place, CalendarDay, Task, NewsItem, GalleryItem, SyncedSettings, Quote } from './types';

export type TokenStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

let base = '/api';
let store: TokenStore = localStorage;

/** For the TV app (lg/), which is not served by the API and keeps its tokens elsewhere. */
export function configureApi(options: { base: string; store: TokenStore }) {
  base = options.base;
  store = options.store;
}

const AUTH_TOKEN_KEY = 'authToken';
const AUTH_USER_KEY = 'authenticatedUser';
const REFRESH_TOKEN_KEY = 'refreshToken';

export interface AuthUser {
  id: string;
  email: string;
  is_admin: boolean;
}

/** An error whose message is meant for the user. */
export class Explained extends Error {}

export function getAuthToken(): string | null {
  return store.getItem(AUTH_TOKEN_KEY);
}

export function getAuthUser(): AuthUser | null {
  try {
    const raw = store.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function clearAuth() {
  store.removeItem(AUTH_TOKEN_KEY);
  store.removeItem(AUTH_USER_KEY);
  store.removeItem(REFRESH_TOKEN_KEY);
}

function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/** Signs this browser in, unless the account needs a two-factor code that wasn't given. */
export async function login(email: string, password: string, totpCode?: string): Promise<{ requiresTwoFactor?: boolean }> {
  const res = await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, totpCode }),
  });
  if (res.status >= 500) throw new Error('Sign-in is temporarily unavailable. Please try again shortly.');
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    // Neutrino's own errors have the message one level down.
    const { message, error } = err as { message?: string; error?: { message?: string } };
    throw new Error(message ?? error?.message ?? 'Invalid email or password');
  }
  const data = await res.json() as { token?: string; refresh_token?: string; user?: AuthUser; requiresTwoFactor?: boolean };
  if (data.requiresTwoFactor) return { requiresTwoFactor: true };
  const token = data.token ?? '';
  const refreshToken = data.refresh_token ?? '';
  if (!token) throw new Error('Sign-in is temporarily unavailable. Please try again shortly.');
  const user: AuthUser = data.user ?? { id: '', email, is_admin: false };
  storeSession(token, refreshToken, user);
  return {};
}

export function storeSession(token: string, refreshToken: string, user: AuthUser) {
  store.setItem(AUTH_TOKEN_KEY, token);
  store.setItem(AUTH_USER_KEY, JSON.stringify(user));
  if (refreshToken) store.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

/** Ends the session on the server, as far as it can be reached, and forgets it either way. */
export async function logout(): Promise<void> {
  const refreshToken = store.getItem(REFRESH_TOKEN_KEY);
  clearAuth();
  if (!refreshToken) return;
  await fetch(`${base}/auth/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  }).catch(() => {});
}

// ── Signing in a TV ───────────────────────────────────────────

async function pairingJson<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({})) as { message?: string };
  if (!res.ok) throw new Error(body.message ?? 'Sign-in is temporarily unavailable. Please try again shortly.');
  return body as T;
}

/** The TV that is showing this code. */
export const fetchPairing = (code: string): Promise<{ deviceName: string }> =>
  fetch(`${base}/tv/pairings/${encodeURIComponent(code)}`).then(r => pairingJson<{ deviceName: string }>(r));

/** Signs that TV in. This browser's own session is not involved. */
export const loginTv = (code: string, credentials: { email: string; password: string; totpCode?: string }): Promise<{ requiresTwoFactor?: boolean }> =>
  fetch(`${base}/tv/pairings/${encodeURIComponent(code)}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  }).then(r => pairingJson<{ requiresTwoFactor?: boolean }>(r));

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
  const refreshToken = store.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) expireSession();
  const res = await fetch(`${base}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  // The user logged out (or in again) while this was in flight; leave that session alone.
  if (store.getItem(REFRESH_TOKEN_KEY) !== refreshToken) throw new Error('Session changed');
  // Only a rejected token ends the session; an outage (5xx) or rate limit should not log the user out.
  if ([400, 401, 403].includes(res.status)) expireSession();
  const data = await readJson<{ token: string; refresh_token: string }>(res);
  if (store.getItem(REFRESH_TOKEN_KEY) !== refreshToken) throw new Error('Session changed');
  if (!data.token) expireSession();
  store.setItem(AUTH_TOKEN_KEY, data.token);
  if (data.refresh_token) store.setItem(REFRESH_TOKEN_KEY, data.refresh_token);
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

export const fetchWeather = (lat: number, lon: number): Promise<Weather> =>
  fetch(`${base}/weather?tz=${TZ}&lat=${lat}&lon=${lon}`).then(r => {
    if (r.status === 404) throw new Explained('There is no forecast for where you are. It covers the US only.');
    return readJson<Weather>(r);
  });

/** US cities by that name. "Portland, ME" narrows it to a state. */
export const findPlaces = (q: string): Promise<Place[]> =>
  fetch(`${base}/places?${new URLSearchParams({ q })}`).then(r => readJson<Place[]>(r));

export const fetchCalendar = (): Promise<CalendarDay[]> =>
  fetchWithAuth(`${base}/calendar?tz=${TZ}`).then(r => readJson<CalendarDay[]>(r));

export const fetchTasks = (listId?: string): Promise<Task[]> => {
  const url = listId
    ? `${base}/tasks?tz=${TZ}&listId=${encodeURIComponent(listId)}`
    : `${base}/tasks?tz=${TZ}`;
  return fetchWithAuth(url).then(r => readJson<Task[]>(r));
};

export const createTask = (title: string, position: number, dueDate?: string): Promise<Task> =>
  fetchWithAuth(`${base}/tasks?tz=${TZ}`, {
    method: 'POST',
    body: JSON.stringify({ title, position, dueDate: dueDate ?? null }),
  }).then(r => readJson<Task>(r));

export const updateTask = (id: string, patch: { done?: boolean; title?: string; dueDate?: string | null }): Promise<Task> =>
  fetchWithAuth(`${base}/tasks/${encodeURIComponent(id)}?tz=${TZ}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  }).then(r => readJson<Task>(r));

/** Every task's id, in the order wanted. */
export const reorderTasks = (taskIds: string[]): Promise<void> =>
  fetchWithAuth(`${base}/tasks/reorder`, { method: 'POST', body: JSON.stringify({ taskIds }) })
    .then(res => {
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    });

export const deleteTask = (id: string): Promise<void> =>
  fetchWithAuth(`${base}/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' })
    .then(res => {
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    });

export const fetchSettings = (): Promise<SyncedSettings> =>
  fetchWithAuth(`${base}/settings`).then(r => readJson<SyncedSettings>(r));

/** Changes the fields given, and leaves the rest as they are. */
export const saveSettings = (part: Partial<SyncedSettings>): Promise<SyncedSettings> =>
  fetchWithAuth(`${base}/settings`, { method: 'PATCH', body: JSON.stringify(part) }).then(r => readJson<SyncedSettings>(r));

/** A batch in no particular order, from the sources the user has chosen. */
export const fetchQuotes = (): Promise<Quote[]> => fetchWithAuth(`${base}/quotes`).then(r => readJson<Quote[]>(r));

export interface ReadwiseConnection {
  /** Whether this server can keep a token. */
  available: boolean;
  connected: boolean;
  /** The token no longer works. */
  refused: boolean;
  /** Highlights short enough to show, once they have been loaded. */
  count: number | null;
}
const readwise = async (init?: RequestInit): Promise<ReadwiseConnection> => {
  const res = await fetchWithAuth(`${base}/quotes/readwise`, init);
  if (res.ok) return res.json() as Promise<ReadwiseConnection>;
  const { error } = await res.json().catch(() => ({})) as { error?: string };
  throw new Error(error ?? 'Something went wrong. Try again in a moment.');
};
export const fetchReadwise = () => readwise();
export const connectReadwise = (token: string) => readwise({ method: 'PUT', body: JSON.stringify({ token }) });
export const disconnectReadwise = () => readwise({ method: 'DELETE' });

export interface NewsTopics { topics: string[]; max: number }
export const fetchNewsTopics = (): Promise<NewsTopics> => fetch(`${base}/news/topics`).then(r => readJson<NewsTopics>(r));

/** On these topics, or the server's default ones. */
export const fetchNews = (topics?: string[]): Promise<NewsItem[]> =>
  fetch(`${base}/news${topics ? `?${new URLSearchParams({ topics: topics.join(',') })}` : ''}`).then(r => {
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
  fetch(`${base}/news/${encodeURIComponent(uuid)}`).then(r => readJson<{ data: NewsDetails }>(r)).then(d => d.data);

export const fetchGallery = (): Promise<GalleryItem[]> => fetch(`${base}/gallery`).then(r => readJson<GalleryItem[]>(r));
