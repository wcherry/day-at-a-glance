import type { Theme, CalendarMode, TaskColors } from '../types';
import WeatherStrip from '../components/WeatherStrip';
import CalendarWidget from '../components/CalendarWidget';
import TasksWidget from '../components/TasksWidget';
import NewsWidget from '../components/NewsWidget';
import ClockWithIcons from '../components/ClockWithIcons';

interface FixedLayoutProps {
  theme: Theme;
  units: 'F' | 'C';
  fmt: '12h' | '24h';
  calendarMode: CalendarMode;
  taskColors: TaskColors;
}

export default function FixedLayout({ theme, units, fmt, calendarMode, taskColors }: FixedLayoutProps) {
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '3fr 1fr',
      gridTemplateRows: '1fr 2fr 1fr',
      gap: 14,
      padding: 18,
      height: '100%',
      boxSizing: 'border-box',
    }}>
      <div style={{ gridColumn: '1 / -1', gridRow: '1 / 2', minHeight: 0 }}>
        <WeatherStrip theme={theme} units={units} fmt={fmt} flat />
      </div>
      <div style={{ gridColumn: '1 / 2', gridRow: '2 / 3', minHeight: 0 }}>
        <CalendarWidget theme={theme} calendarMode={calendarMode} flat />
      </div>
      <div style={{ gridColumn: '2 / 3', gridRow: '2 / 3', minHeight: 0 }}>
        <TasksWidget theme={theme} taskColors={taskColors} flat />
      </div>
      <div style={{ gridColumn: '1 / 2', gridRow: '3 / 4', minHeight: 0 }}>
        <NewsWidget theme={theme} flat />
      </div>
      <div style={{ gridColumn: '2 / 3', gridRow: '3 / 4', minHeight: 0 }}>
        <ClockWithIcons theme={theme} fmt={fmt} flat />
      </div>
    </div>
  );
}
