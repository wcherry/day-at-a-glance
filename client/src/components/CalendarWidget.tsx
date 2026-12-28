import { useState } from 'react';
import { useCalendar } from '../hooks/useData';
import { Stale, Waiting } from './LoadState';
import type { Theme, CalendarDay, CalendarEvent, CalendarMode } from '../types';

interface CalendarWidgetProps {
  theme: Theme;
  calendarMode: CalendarMode;
  flat?: boolean;
}

export const EVENT_COLORS: Record<string, { bg: string; bar: string; text: string }> = {
  blue:   { bg: 'rgba(80,140,220,0.35)',  bar: '#3a7ad8', text: '#0a2540' },
  violet: { bg: 'rgba(140,100,220,0.32)', bar: '#7a4ad8', text: '#1a0a3a' },
  amber:  { bg: 'rgba(240,180,80,0.38)',  bar: '#d89a2a', text: '#3a2a0a' },
  rose:   { bg: 'rgba(230,110,140,0.32)', bar: '#d8487a', text: '#3a0a1a' },
  teal:   { bg: 'rgba(80,200,180,0.32)',  bar: '#2aa898', text: '#0a2a28' },
  green:  { bg: 'rgba(120,200,100,0.32)', bar: '#5aaa3a', text: '#1a2a0a' },
};

function Segmented({ value, onChange, options, theme }: {
  value: string; onChange: (v: string) => void; options: [string, string][]; theme: Theme;
}) {
  return (
    <div style={{ display: 'inline-flex', padding: 3, borderRadius: 999, background: theme.chip, border: `1px solid ${theme.glassBorder}` }}>
      {options.map(([k, label]) => {
        const active = k === value;
        return (
          <button key={k} onClick={() => onChange(k)} style={{
            padding: '5px 12px', borderRadius: 999, border: 'none',
            background: active ? theme.text : 'transparent',
            color: active ? (theme.name === 'night' ? '#1a1a2e' : '#fff') : theme.text,
            fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all .2s',
          }}>{label}</button>
        );
      })}
    </div>
  );
}

function AgendaItem({ event }: { event: CalendarEvent }) {
  const colors = EVENT_COLORS[event.color] ?? EVENT_COLORS['blue'];
  const startH = Math.floor(event.start);
  const startM = Math.round((event.start - startH) * 60);
  const endH = Math.floor(event.end);
  const endM = Math.round((event.end - endH) * 60);
  const fmt = (h: number, m: number) => `${h % 12 || 12}:${String(m).padStart(2, '0')}${h % 24 >= 12 ? 'p' : 'a'}`;
  return (
    <div style={{
      background: colors.bg, borderRadius: 8, padding: '6px 8px',
      borderLeft: `3px solid ${colors.bar}`, marginBottom: 4,
    }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: colors.text, lineHeight: 1.3 }}>{event.title}</div>
      <div style={{ fontSize: 10, color: colors.text, opacity: 0.75 }}>{event.allDay ? 'All day' : `${fmt(startH, startM)}–${fmt(endH, endM)}`}</div>
      {event.loc && <div style={{ fontSize: 10, color: colors.text, opacity: 0.6 }}>{event.loc}</div>}
    </div>
  );
}

function HourlyMini({ day, theme }: { day: CalendarDay; theme: Theme }) {
  const START_H = 8, END_H = 20;
  const ROW_H = 36;
  const totalH = (END_H - START_H) * ROW_H;
  return (
    <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
      {day.events.filter(ev => ev.allDay).map((ev, i) => <AgendaItem key={i} event={ev} />)}
      <div style={{ position: 'relative', height: totalH }}>
        {Array.from({ length: END_H - START_H }, (_, i) => (
          <div key={i} style={{ height: ROW_H, borderTop: `1px solid ${theme.glassBorder}`, position: 'relative' }}>
            <span style={{ fontSize: 9, color: theme.sub, position: 'absolute', top: 2, left: 0 }}>
              {((START_H + i) % 12 || 12)}{START_H + i >= 12 ? 'p' : 'a'}
            </span>
          </div>
        ))}
        {day.events.filter(ev => !ev.allDay).map((ev, i) => {
          const colors = EVENT_COLORS[ev.color] ?? EVENT_COLORS['blue'];
          // Keep events that run past the visible hours inside the grid
          const minH = ROW_H * 0.4;
          const top = Math.min(totalH - minH, Math.max(0, (ev.start - START_H) * ROW_H));
          const bottom = Math.min(totalH, (ev.end - START_H) * ROW_H);
          const height = Math.max(minH, bottom - top);
          return (
            <div key={i} style={{
              position: 'absolute', left: 18, right: 2,
              top, height,
              background: colors.bg, borderLeft: `3px solid ${colors.bar}`,
              borderRadius: 4, padding: '2px 4px', overflow: 'hidden',
            }}>
              <div style={{ fontSize: 10, fontWeight: 600, color: colors.text }}>{ev.title}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DayColumn({ day, isToday, mode, theme }: {
  day: CalendarDay; isToday: boolean; mode: CalendarMode; theme: Theme;
}) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      background: isToday ? theme.chip : 'transparent',
      border: isToday ? `1px solid ${theme.glassBorder}` : 'none',
      borderRadius: 16, padding: '10px 8px', minHeight: 0, overflow: 'hidden',
    }}>
      <div style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: isToday ? theme.accent : theme.sub }}>
          {isToday ? 'Today' : day.dayName}
        </div>
        <div style={{ fontFamily: "'Instrument Serif', serif", fontSize: 28, lineHeight: 1, color: theme.text }}>
          {day.date}
        </div>
        <div style={{ fontSize: 10, color: theme.sub }}>{day.month}</div>
      </div>
      {mode === 'agenda' ? (
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {day.events.length === 0
            ? <div style={{ fontSize: 11, color: theme.sub, opacity: 0.5 }}>Free</div>
            : day.events.map((ev, i) => <AgendaItem key={i} event={ev} />)
          }
        </div>
      ) : (
        <HourlyMini day={day} theme={theme} />
      )}
    </div>
  );
}

export default function CalendarWidget({ theme, calendarMode, flat = false }: CalendarWidgetProps) {
  const calendar = useCalendar(), days = calendar.data;
  const [mode, setMode] = useState<CalendarMode>(calendarMode);

  const glassBg = flat
    ? (theme.name === 'night' ? 'rgba(20,18,40,0.22)' : 'rgba(255,255,255,0.18)')
    : theme.glassBg;

  return (
    <div id="widget-calendar" style={{
      background: glassBg,
      backdropFilter: flat ? 'blur(18px) saturate(140%)' : 'blur(24px) saturate(160%)',
      WebkitBackdropFilter: flat ? 'blur(18px) saturate(140%)' : 'blur(24px) saturate(160%)',
      border: flat ? 'none' : `1px solid ${theme.glassBorder}`,
      borderRadius: 24, padding: 20,
      boxShadow: flat ? 'none' : '0 8px 28px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.4)',
      color: theme.text, height: '100%', display: 'flex', flexDirection: 'column',
      overflow: 'hidden',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', fontWeight: 700, color: theme.sub }}>Schedule · Next 5 days</div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>This week{' '}<Stale of={calendar} what="your calendar" theme={theme} /></div>
        </div>
        <Segmented
          value={mode}
          onChange={(v) => setMode(v as CalendarMode)}
          options={[['agenda', 'Agenda'], ['hourly', 'Hourly']]}
          theme={theme}
        />
      </div>
      {!days ? (
        <Waiting of={calendar} what="your calendar" theme={theme} />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '2.2fr 1fr 1fr 1fr 1fr', gap: 8, flex: 1, minHeight: 0 }}>
          {days.slice(0, 5).map((day, i) => (
            <DayColumn key={i} day={day} isToday={i === 0} mode={mode} theme={theme} />
          ))}
        </div>
      )}
    </div>
  );
}
