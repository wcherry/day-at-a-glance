import { describe, expect, it } from 'vitest';
import type { Weather, WeatherAlert } from '../../../client/src/types';
import { activeAlerts, alertText, nextSun } from '../../../client/src/weather';

const now = new Date(2026, 11, 28, 16, 0); // a Monday
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m).toISOString();
const alert = (a: Partial<WeatherAlert>): WeatherAlert => ({ event: 'Flood Warning', severity: 'severe', onset: at(28, 9), ends: at(28, 22), ...a });

describe('alerts', () => {
  it('says until when, or from when', () => {
    expect(alertText(alert({}), now, '12h')).toBe('Flood Warning until 10:00 PM');
    expect(alertText(alert({ ends: at(29, 6, 30) }), now, '24h')).toBe('Flood Warning until Tue 06:30');
    expect(alertText(alert({ ends: at(39, 6) }), now, '12h')).toBe('Flood Warning until Jan 8');
    expect(alertText(alert({ onset: at(28, 18) }), now, '12h')).toBe('Flood Warning from 6:00 PM');
    expect(alertText(alert({ ends: null }), now, '12h')).toBe('Flood Warning');
  });
  it('drops those that are over', () => {
    const alerts = [alert({ ends: at(28, 15) }), alert({ event: 'Wind Advisory', ends: null }), alert({})];
    expect(activeAlerts({ alerts } as Weather, now).map((a) => a.event)).toEqual(['Wind Advisory', 'Flood Warning']);
    expect(activeAlerts({ alerts: null } as Weather, now)).toEqual([]);
    expect(activeAlerts({} as Weather, now)).toEqual([]);
  });
});

it('tells which of sunrise and sunset is next', () => {
  const w = { sunrise: 7.25, sunset: 16.75 } as Weather, when = (h: number) => nextSun(w, new Date(2026, 11, 28, h), '12h');
  expect([3, 12, 20].map(when)).toEqual(['Sunrise 7:15 AM', 'Sunset 4:45 PM', 'Sunrise 7:15 AM']);
  expect(nextSun({ sunrise: null, sunset: null } as Weather, now, '12h')).toBeNull();
  expect(nextSun({} as Weather, now, '12h')).toBeNull();
});
