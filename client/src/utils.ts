import type { Theme, ThemeOverride } from './types';

export const fToC = (f: number): number => Math.round(((f - 32) * 5) / 9);
export const formatTemp = (f: number, units: 'F' | 'C'): string =>
  units === 'C' ? `${fToC(f)}°` : `${Math.round(f)}°`;

export const formatHour = (h: number, fmt: '12h' | '24h'): string => {
  if (fmt === '24h') return `${String(Math.floor(h)).padStart(2, '0')}:00`;
  const ampm = h >= 12 && h < 24 ? 'pm' : 'am';
  let hh = Math.floor(h) % 12;
  if (hh === 0) hh = 12;
  return `${hh}${ampm}`;
};

/** Decimal hours as a clock time: 14.5 is "2:30 PM". */
export function fmtHours(hours: number, fmt: '12h' | '24h'): string {
  const minutes = Math.round(hours * 60), h = Math.floor(minutes / 60) % 24, m = String(minutes % 60).padStart(2, '0');
  if (fmt === '24h') return `${String(h).padStart(2, '0')}:${m}`;
  return `${h % 12 || 12}:${m} ${h >= 12 ? 'PM' : 'AM'}`;
}

export const fmtClock = (date: Date, fmt: '12h' | '24h'): string => {
  let h = date.getHours();
  const m = date.getMinutes();
  if (fmt === '24h') return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12; if (h === 0) h = 12;
  return `${h}:${String(m).padStart(2, '0')} ${ampm}`;
};

export function themeForHour(h: number, override: ThemeOverride): Theme {
  const pick = override === 'auto'
    ? (h < 6 ? 'night' : h < 11 ? 'morning' : h < 17 ? 'day' : h < 20 ? 'evening' : 'night')
    : override;
  const themes: Record<string, Theme> = {
    morning: { name: 'morning', text: '#1a1410', sub: 'rgba(40,28,20,0.65)', accent: '#d97a3a', glassBg: 'rgba(255,245,235,0.32)', glassBorder: 'rgba(255,255,255,0.55)', chip: 'rgba(255,255,255,0.45)', overlay: 'linear-gradient(180deg, rgba(255,210,170,0.18) 0%, rgba(255,180,140,0.10) 100%)' },
    day:     { name: 'day',     text: '#0f1a26', sub: 'rgba(15,26,38,0.65)',  accent: '#1976d2', glassBg: 'rgba(255,255,255,0.32)', glassBorder: 'rgba(255,255,255,0.55)', chip: 'rgba(255,255,255,0.45)', overlay: 'linear-gradient(180deg, rgba(180,210,240,0.12) 0%, rgba(255,255,255,0.05) 100%)' },
    evening: { name: 'evening', text: '#1a0f14', sub: 'rgba(35,18,24,0.65)', accent: '#c84a6a', glassBg: 'rgba(255,235,225,0.28)', glassBorder: 'rgba(255,230,210,0.50)', chip: 'rgba(255,255,255,0.42)', overlay: 'linear-gradient(180deg, rgba(255,160,120,0.18) 0%, rgba(180,80,100,0.12) 100%)' },
    night:   { name: 'night',   text: '#f0eafc', sub: 'rgba(240,234,252,0.72)', accent: '#a78bfa', glassBg: 'rgba(20,18,40,0.32)', glassBorder: 'rgba(255,255,255,0.18)', chip: 'rgba(255,255,255,0.14)', overlay: 'linear-gradient(180deg, rgba(30,20,60,0.25) 0%, rgba(10,10,30,0.40) 100%)' },
  };
  return themes[pick] ?? themes['day'];
}
