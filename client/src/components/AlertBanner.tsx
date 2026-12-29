import type { TimeFormat, WeatherAlert } from '../types';
import { alertText } from '../weather';

/** Warnings from the National Weather Service, in the color of the worst. */
export default function AlertBanner({ alerts, now, fmt }: { alerts: WeatherAlert[]; now: Date; fmt: TimeFormat }) {
  if (!alerts.length) return null;
  const mild = alerts[0].severity === 'moderate';
  return (
    <div id="weather-alerts" role="alert" style={{
      flexShrink: 0, minHeight: 42, boxSizing: 'border-box', borderRadius: 14,
      // Clear of the user menu
      padding: '8px 18px', marginRight: 56,
      display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 4,
      background: mild ? '#f2b33d' : '#b3261e', color: mild ? '#2a1a00' : '#fff', fontSize: 15, fontWeight: 600,
    }}>
      {alerts.map(a => <span key={a.event}><span aria-hidden="true">⚠︎ </span>{alertText(a, now, fmt)}</span>)}
    </div>
  );
}
