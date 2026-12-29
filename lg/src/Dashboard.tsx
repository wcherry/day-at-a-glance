import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import Background from '../../client/src/components/Background';
import { fetchCalendar, fetchGallery, fetchNews, fetchTasks, fetchWeather, updateTask } from '../../client/src/api';
import { useThumbnails } from '../../client/src/hooks/useThumbnails';
import { useQuotes } from '../../client/src/hooks/useQuotes';
import { useSettings } from '../../client/src/hooks/useSettings';
import type { CalendarDay, NewsItem, Task } from '../../client/src/types';
import { themeForHour } from '../../client/src/utils';
import { activeAlerts } from '../../client/src/weather';
import type { Account } from './account';
import { leaveApp } from './bus';
import { Alerts, CalendarCard, ClockCard, NewsCard, TasksCard, WeatherCard } from './Cards';
import { useNow, usePolled } from '../../client/src/hooks/usePolled';
import { inOrder } from './model';
import { useRemote } from './remote';
import { forgetSettings, readSettings, saveSettings, type Settings } from './settings';
import { surfaceOf } from './surfaces';
import { DaySheet, PlaceSheet, QuotesSheet, SettingsSheet, StorySheet, TopicsSheet, type ThemeName } from './Sheets';

const IDLE_MILLIS = 45_000;

/** What can be on screen over the dashboard. Each is left by Back, to the one under it. */
type Screen = { is: 'day'; day: CalendarDay; today: boolean } | { is: 'story'; item: NewsItem } | { is: 'settings' } | { is: 'place' } | { is: 'topics' } | { is: 'quotes' };

/** Screens underneath stay as they were left, out of reach. The one on top gives the focus back when it closes. */
function Layer({ active, children }: { active: boolean; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null), had = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (active && !root.current?.contains(document.activeElement)) had.current?.focus({ preventScroll: true });
  }, [active]);
  return <div ref={root} className="layer" onFocus={(e) => { had.current = e.target as HTMLElement; }} {...(active ? {} : { inert: '' })}>{children}</div>;
}

/** With nothing pressed for a while, the highlight goes and lists return to their start: this is mostly looked at. */
function useIdleBlur(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const used = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
        document.querySelectorAll('[data-scroll]').forEach((list) => list.scrollTo({ top: 0, left: 0, behavior: 'smooth' }));
      }, IDLE_MILLIS);
    };
    window.addEventListener('keydown', used, true);
    window.addEventListener('pointermove', used, true);
    return () => { clearTimeout(timer); window.removeEventListener('keydown', used, true); window.removeEventListener('pointermove', used, true); };
  }, []);
}

export function Dashboard({ account, onRemove }: { account: Account; onRemove: () => void }) {
  const [settings, setSettings] = useState(readSettings);
  const [stack, setStack] = useState<Screen[]>([]);
  const now = useNow(), today = now.toDateString(), { place } = settings;

  const calendar = usePolled(fetchCalendar, today);
  const tasks = usePolled(() => fetchTasks().then(inOrder), today);
  const synced = useSettings(), topics = synced.settings?.newsTopics;
  const quotes = useQuotes(synced.settings);
  // Once the user's topics are known, or can't be, when the server's own will do.
  const news = usePolled(synced.ready ? () => fetchNews(topics) : null, `${synced.ready} ${topics?.join(',') ?? ''}`);
  const stories = useThumbnails(news.data);
  const gallery = usePolled(fetchGallery, '');
  const weather = usePolled(place && (() => fetchWeather(place.lat, place.lon)), place ? `${place.lat},${place.lon}` : '');

  const alerts = place ? activeAlerts(weather.data, now) : [];

  const top = !stack.length;
  const open = (screen: Screen) => setStack((s) => [...s, screen]);
  const back = () => setStack((s) => s.slice(0, -1));
  const change = (part: Partial<Settings>) => setSettings((s) => { const all = { ...s, ...part }; saveSettings(all); return all; });
  useRemote(leaveApp, top);
  useIdleBlur();

  const toggle = async (task: Task) => {
    const mark = (done: boolean) => tasks.set((all) => all.map((t) => (t.id === task.id ? { ...t, done } : t)));
    mark(!task.done);
    try { await updateTask(task.id, { done: !task.done }); } catch (e) { console.error('task', e); mark(task.done); }
  };

  const theme = themeForHour(now.getHours(), settings.theme), surface = surfaceOf(theme);
  const colors = {
    '--text': theme.text, '--sub': surface.sub, '--accent': surface.accent, '--rain': surface.rain,
    '--card': surface.card, '--panel': surface.panel, '--chip': surface.chip,
  } as CSSProperties;

  const show = (screen: Screen, active: boolean) => {
    switch (screen.is) {
      case 'day': return <DaySheet day={screen.day} today={screen.today} settings={settings} now={now} active={active} onClose={back} />;
      case 'story': return <StorySheet item={screen.item} active={active} onClose={back} />;
      case 'place': return <PlaceSheet server={account.server} active={active} onDone={(p) => { change({ place: p }); back(); }} onClose={back} />;
      case 'topics': return <TopicsSheet synced={synced} active={active} onClose={back} />;
      case 'quotes': return <QuotesSheet synced={synced} active={active} onClose={back} />;
      case 'settings': return (
        <SettingsSheet settings={settings} themeNow={theme.name as ThemeName} gallery={gallery.data ?? []} email={account.email} active={active} topics={topics} onTopics={() => open({ is: 'topics' })} quotes={synced.settings?.quotes} onQuotes={() => open({ is: 'quotes' })} onChange={change}
          onPlace={() => open({ is: 'place' })} onRemove={() => { forgetSettings(); onRemove(); }} onClose={back} />
      );
    }
  };
  return (
    <div className="stage" style={colors}>
      <Background photoId={settings.photoId} gallery={gallery.data ?? []} effects={settings.motion ? ['zoom', 'tint'] : ['tint']} intensity={0} theme={{ ...theme, overlay: surface.overlay }} />
      <Layer active={top}>
        <div className={`dashboard ${settings.size}${alerts.length ? ' alerting' : ''}`}>
          <ClockCard now={now} settings={settings} offline={calendar.failed && tasks.failed} onSettings={() => open({ is: 'settings' })} />
          <WeatherCard weather={weather} quotes={quotes} settings={settings} theme={theme} now={now} onPlace={() => open({ is: 'place' })} />
          {alerts.length > 0 && <Alerts alerts={alerts} settings={settings} now={now} />}
          <CalendarCard days={calendar} settings={settings} now={now} onDay={(day, isToday) => open({ is: 'day', day, today: isToday })} />
          <TasksCard tasks={tasks} onToggle={(t) => void toggle(t)} />
          <NewsCard news={news} stories={stories} active={top} onOpen={(item) => open({ is: 'story', item })} />
        </div>
      </Layer>
      {stack.map((screen, i) => <Layer key={i} active={i === stack.length - 1}>{show(screen, i === stack.length - 1)}</Layer>)}
    </div>
  );
}
