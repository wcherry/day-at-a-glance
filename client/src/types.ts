export interface HourlyWeather {
  h: number; f: number; cond: string; pop: number;
}
export interface ThreeDayForecast {
  day: string; highF: number; lowF: number; cond: string;
}
export interface WeatherAlert {
  event: string; severity: 'extreme' | 'severe' | 'moderate';
  /** ISO times, null if not given. */
  onset: string | null; ends: string | null;
}
export interface Weather {
  nowF: number; highF: number; lowF: number;
  condition: string; feelsLikeF: number;
  humidity: number; wind: number; location: string;
  hourly: HourlyWeather[];
  threeDay: ThreeDayForecast[];
  /** These are absent from an older server. Decimal hours, null where the sun doesn't rise or set. */
  sunrise?: number | null; sunset?: number | null;
  /** The worst first. Null if they couldn't be loaded. */
  alerts?: WeatherAlert[] | null;
}
export interface Place { name: string; lat: number; lon: number }
export interface CalendarEvent {
  start: number; end: number; allDay: boolean; title: string; loc: string; color: string;
}
export interface CalendarDay {
  label: string; dayName: string; date: number; month: string;
  events: CalendarEvent[];
}
export interface Task {
  id: string; title: string; due: string;
  priority: 'overdue' | 'important' | 'normal'; done: boolean;
  /** These two are absent from an older server. YYYY-MM-DD, null if it has none. */
  dueDate?: string | null; position?: number;
}
export interface NewsItem {
  id: number; src: string; time: string; category: string; title: string;
  published_at: string; url: string; uuid: string;
  /** Null if it has none; absent if the server doesn't know yet. */
  thumbnail?: string | null;
}
export type QuoteSource = 'famous' | 'zenquotes' | 'readwise' | 'mine';
export interface Quote { text: string; author: string; work: string; source: QuoteSource }
export interface QuoteSettings { on: boolean; /** Seconds between flips. */ every: number; sources: QuoteSource[] }
export interface MyQuote { text: string; author: string }
/** Follows the user to every device. The fields are checked by src/routes/settings.ts. */
export interface SyncedSettings {
  newsTopics: string[];
  /** These two are absent from a server older than them. */
  quotes?: QuoteSettings;
  myQuotes?: MyQuote[];
}
export interface GalleryItem {
  id: string; label: string; css: string; tint: string;
}
export type CalendarMode = 'agenda' | 'hourly';
export type TimeFormat = '12h' | '24h';
export type TempUnit = 'F' | 'C';
export type ThemeOverride = 'auto' | 'morning' | 'day' | 'evening' | 'night';
export interface Theme {
  name: string; text: string; sub: string; accent: string;
  glassBg: string; glassBorder: string; chip: string; overlay: string;
}
export interface TaskColors { overdue: string; important: string; normal: string; }
