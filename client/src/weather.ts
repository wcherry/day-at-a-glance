import type { TimeFormat, Weather, WeatherAlert } from './types';
import { fmtHours } from './utils';

const hoursOf = (d: Date) => d.getHours() + d.getMinutes() / 60;

/** The alerts that are not over yet. What is shown may have been loaded a while ago. */
export const activeAlerts = (w: Weather | null, now: Date): WeatherAlert[] =>
  (w?.alerts ?? []).filter(a => !a.ends || Date.parse(a.ends) > now.getTime());

/** With the day unless that is today, and as a date from about a week on. */
function moment(iso: string, now: Date, fmt: TimeFormat): string {
  const at = new Date(iso), time = fmtHours(hoursOf(at), fmt);
  if (at.toDateString() === now.toDateString()) return time;
  if (at.getTime() - now.getTime() < 6 * 86_400_000) return `${at.toLocaleDateString('en-US', { weekday: 'short' })} ${time}`;
  return at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** "Flood Warning until 10:00 PM", or from when if it has yet to start. */
export function alertText({ event, onset, ends }: WeatherAlert, now: Date, fmt: TimeFormat): string {
  if (onset && Date.parse(onset) > now.getTime()) return `${event} from ${moment(onset, now, fmt)}`;
  return ends ? `${event} until ${moment(ends, now, fmt)}` : event;
}

/** "Sunset 4:43 PM" or "Sunrise 7:20 AM", whichever comes next. Null where the sun does neither. */
export function nextSun({ sunrise, sunset }: Weather, now: Date, fmt: TimeFormat): string | null {
  if (sunrise == null || sunset == null) return null;
  const until = (h: number) => (h - hoursOf(now) + 24) % 24;
  return until(sunrise) < until(sunset) ? `Sunrise ${fmtHours(sunrise, fmt)}` : `Sunset ${fmtHours(sunset, fmt)}`;
}
