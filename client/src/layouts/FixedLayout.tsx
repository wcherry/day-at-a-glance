import type { Theme, Place, CalendarMode, TaskColors, SyncedSettings } from '../types';
import ErrorBoundary from '../components/ErrorBoundary';
import WeatherStrip from '../components/WeatherStrip';
import CalendarWidget from '../components/CalendarWidget';
import TasksWidget from '../components/TasksWidget';
import NewsWidget from '../components/NewsWidget';
import ClockWidget from '../components/ClockWidget';

interface FixedLayoutProps {
  theme: Theme;
  units: 'F' | 'C';
  fmt: '12h' | '24h';
  calendarMode: CalendarMode;
  taskColors: TaskColors;
  newsTopics: string[] | undefined;
  newsReady: boolean;
  settings: SyncedSettings | null;
  place: Place | null;
  onChooseCity: () => void;
}

export default function FixedLayout({ theme, units, fmt, calendarMode, taskColors, newsTopics, newsReady, settings, place, onChooseCity }: FixedLayoutProps) {
  return (
    <div style={{
      display: 'grid',
      // From 0, so that wide content is made to fit and does not widen its column.
      gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 1fr)',
      gridTemplateRows: '1fr 2fr 1fr',
      gap: 14,
      padding: 18,
      height: '100%',
      boxSizing: 'border-box',
    }}>
      <div style={{ gridColumn: '1 / -1', gridRow: '1 / 2', minHeight: 0 }}>
        <ErrorBoundary name="Weather" theme={theme}>
          <WeatherStrip theme={theme} units={units} fmt={fmt} settings={settings} place={place} onChooseCity={onChooseCity} flat />
        </ErrorBoundary>
      </div>
      <div style={{ gridColumn: '1 / 2', gridRow: '2 / 3', minHeight: 0 }}>
        <ErrorBoundary name="Calendar" theme={theme}>
          <CalendarWidget theme={theme} calendarMode={calendarMode} flat />
        </ErrorBoundary>
      </div>
      <div style={{ gridColumn: '2 / 3', gridRow: '2 / 3', minHeight: 0 }}>
        <ErrorBoundary name="Tasks" theme={theme}>
          <TasksWidget theme={theme} taskColors={taskColors} flat />
        </ErrorBoundary>
      </div>
      <div style={{ gridColumn: '1 / 2', gridRow: '3 / 4', minHeight: 0 }}>
        <ErrorBoundary name="News" theme={theme}>
          <NewsWidget theme={theme} topics={newsTopics} ready={newsReady} flat />
        </ErrorBoundary>
      </div>
      <div style={{ gridColumn: '2 / 3', gridRow: '3 / 4', minHeight: 0 }}>
        <ErrorBoundary name="Clock" theme={theme}>
          <ClockWidget theme={theme} fmt={fmt} flat />
        </ErrorBoundary>
      </div>
    </div>
  );
}
