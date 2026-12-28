import type { TempUnit, ThemeOverride, TimeFormat } from '../../client/src/types';

export interface Place { name: string; lat: number; lon: number }
export type Size = 'standard' | 'compact';
export interface Settings {
  size: Size;
  units: TempUnit;
  fmt: TimeFormat;
  theme: ThemeOverride;
  photoId: string;
  motion: boolean;
  place: Place | null;
}
const KEY = 'daagtv.settings';
export const DEFAULTS: Settings = { size: 'standard', units: 'F', fmt: '12h', theme: 'auto', photoId: 'alpine', motion: true, place: null };

export function readSettings(): Settings {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return DEFAULTS; }
}
export const saveSettings = (s: Settings) => localStorage.setItem(KEY, JSON.stringify(s));
export const forgetSettings = () => localStorage.removeItem(KEY);

/** The value after this one, round to the first. */
export const next = <T,>(values: readonly T[], now: T): T => values[(values.indexOf(now) + 1) % values.length];
