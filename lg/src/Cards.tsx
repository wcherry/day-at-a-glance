import { useEffect, useRef } from 'react';
import { EVENT_COLORS } from '../../client/src/components/CalendarWidget';
import Flip from '../../client/src/components/Flip';
import Picture from '../../client/src/components/Picture';
import { WxGlyph } from '../../client/src/components/WeatherStrip';
import { useFitText } from '../../client/src/hooks/useFitText';
import type { useQuotes } from '../../client/src/hooks/useQuotes';
import { quoted, SOURCE_NAMES } from '../../client/src/quotes';
import type { CalendarDay, CalendarEvent, NewsItem, Quote, Task, Theme, Weather, WeatherAlert } from '../../client/src/types';
import { formatHour, formatTemp } from '../../client/src/utils';
import { alertText, nextSun } from '../../client/src/weather';
import type { Loaded } from '../../client/src/hooks/usePolled';
import { eventSpan, isOver } from './model';
import type { Settings } from './settings';
import { Button } from './ui';

const TASK_COLORS: Record<Task['priority'], string> = { overdue: '#e34a52', important: '#f0a830', normal: '#7d8590' };
const STORY_MILLIS = 20_000;

/** What a card says while it has nothing to show. */
function Waiting({ of, what }: { of: { failed: boolean; reload: () => void }; what: string }) {
  if (!of.failed) return <div className="waiting">Loading {what}…</div>;
  return <div className="waiting">Couldn’t load {what}.<Button onClick={of.reload}>Try again</Button></div>;
}

export function ClockCard({ now, settings, offline, onSettings }: { now: Date; settings: Settings; offline: boolean; onSettings: () => void }) {
  const [time, half] = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hourCycle: settings.fmt === '24h' ? 'h23' : 'h12' }).split(/\s/);
  return (
    <section className="card clock">
      <div className="time">{time}{half && <small>{half}</small>}</div>
      <div className="under-time">
        <span>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}{offline && <em>Offline</em>}</span>
        <Button className="pill small" onClick={onSettings}>Settings</Button>
      </div>
    </section>
  );
}

function QuoteFace({ quote }: { quote: Quote }) {
  const { box, text } = useFitText(72, 24);
  return (
    <>
      <div className="quote" ref={box}><div ref={text}>{quoted(quote.text)}</div></div>
      <div className="by">
        <span className="who"><b>{quote.author}</b>{quote.author && quote.work && ', '}{quote.work}</span>
        <span className="sub">{quote.source === 'zenquotes' ? 'zenquotes.io' : SOURCE_NAMES[quote.source]}</span>
      </div>
    </>
  );
}

/** Warnings from the National Weather Service, in the color of the worst. In a row of their own, as quotes take the forecast's place. */
export function Alerts({ alerts, settings, now }: { alerts: WeatherAlert[]; settings: Settings; now: Date }) {
  return <section className={`alerts ${alerts[0].severity}`}>⚠︎ {alerts.map((a) => alertText(a, now, settings.fmt)).join('  ·  ')}</section>;
}

export function WeatherCard({ weather, quotes, settings, theme, now, onPlace }: {
  weather: Loaded<Weather>; quotes: ReturnType<typeof useQuotes>; settings: Settings; theme: Theme; now: Date; onPlace: () => void;
}) {
  const w = weather.data, { units, fmt } = settings;
  if (!settings.place) return <section className="card weather"><div className="waiting">Weather needs to know where you are.<Button onClick={onPlace}>Set your city</Button></div></section>;
  if (!w) return <section className="card weather"><Waiting of={weather} what="the weather" /></section>;
  const start = Math.max(0, w.hourly.findIndex((h) => h.h === now.getHours()));
  const hours = settings.size === 'compact' ? 10 : quotes.ready ? 6 : 7;
  const today = (
    <div className="now">
      <WxGlyph cond={w.condition} size={130} theme={theme} />
      <div>
        <div className="degrees">{formatTemp(w.nowF, units)}</div>
        <div className="sub">{formatTemp(w.highF, units)} / {formatTemp(w.lowF, units)}</div>
        <div className="sub sun">{w.alerts === null ? 'Alerts unavailable' : nextSun(w, now, fmt)}</div>
      </div>
    </div>
  );
  const forecast = (
    <>
      <div className="ahead">
        <div className="sub where">{w.location} · <span className="cond">{w.condition}</span> · feels {formatTemp(w.feelsLikeF, units)}</div>
        <div className="hours">
          {w.hourly.slice(start, start + hours).map((h, i) => (
            <div key={i} className="hour">
              <span className="sub">{i ? formatHour(h.h, fmt) : 'Now'}</span>
              <WxGlyph cond={h.cond} size={48} theme={theme} />
              <b>{formatTemp(h.f, units)}</b>
              <span className="rain">{h.pop >= 30 ? `${h.pop}%` : ''}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="days">
        {w.threeDay.map((d) => (
          <div key={d.day}><span className="sub">{d.day}</span><WxGlyph cond={d.cond} size={44} theme={theme} /><b>{formatTemp(d.highF, units)}</b><span className="sub">{formatTemp(d.lowF, units)}</span></div>
        ))}
      </div>
    </>
  );
  if (!quotes.ready) return <section className="card weather">{today}{forecast}</section>;
  const { quote } = quotes;
  // The temperature stays, and the rest shares its place with the quotes.
  return (
    <section className="weather split">
      <div className="card">{today}</div>
      <Flip className="turning" side={quote ? `quote ${quotes.turn}` : 'weather'}>
        <Button className={`card side${quote ? ' quoting' : ''}`} onClick={quotes.flip}>{quote ? <QuoteFace quote={quote} /> : forecast}</Button>
      </Flip>
    </section>
  );
}

export function Event({ event, settings, over, full }: { event: CalendarEvent; settings: Settings; over: boolean; full?: boolean }) {
  const { bg, bar } = EVENT_COLORS[event.color] ?? EVENT_COLORS.blue;
  return (
    <div className={`event${over ? ' over' : ''}`} style={{ background: bg, borderColor: bar }}>
      <b>{event.title}</b>
      <span className="sub">{eventSpan(event, settings.fmt)}{full && event.loc ? ` · ${event.loc}` : ''}</span>
    </div>
  );
}

export function CalendarCard({ days, settings, now, onDay }: { days: Loaded<CalendarDay[]>; settings: Settings; now: Date; onDay: (day: CalendarDay, today: boolean) => void }) {
  if (!days.data) return <section className="card calendar"><Waiting of={days} what="your calendar" /></section>;
  return (
    <section className="card calendar">
      {days.data.slice(0, 5).map((day, i) => {
        // On the card, what is still to come goes first: there may not be room for it all.
        const over = (e: CalendarEvent) => i === 0 && isOver(e, now);
        const events = [...day.events].sort((a, b) => Number(over(a)) - Number(over(b)));
        return (
          <Button key={`${day.month}${day.date}`} className={`day${i ? '' : ' today'}`} onClick={() => onDay(day, !i)}>
            <span className="name">{i ? day.dayName.slice(0, 3) : 'Today'}</span>
            <span className="date">{day.date}</span>
            {events.length ? events.map((e, n) => <Event key={n} event={e} settings={settings} over={over(e)} full={!i} />) : <span className="sub">Free</span>}
          </Button>
        );
      })}
    </section>
  );
}

export function TasksCard({ tasks, onToggle }: { tasks: Loaded<Task[]>; onToggle: (task: Task) => void }) {
  if (!tasks.data) return <section className="card tasks"><Waiting of={tasks} what="your tasks" /></section>;
  const left = tasks.data.filter((t) => !t.done).length;
  return (
    <section className="card tasks">
      <h2>Tasks <span className="sub">{left || ''}</span></h2>
      {!tasks.data.length && <div className="waiting">Nothing to do.</div>}
      <div className="list" data-scroll>
        {tasks.data.map((t) => (
          <Button key={t.id} className={`task${t.done ? ' done' : ''}`} onClick={() => onToggle(t)}>
            <i style={{ borderColor: TASK_COLORS[t.priority], background: t.done ? TASK_COLORS[t.priority] : undefined }}>{t.done && '✓'}</i>
            <span className="title">{t.title}</span>
            <span className="sub">{t.due}</span>
          </Button>
        ))}
      </div>
    </section>
  );
}

/** Stories side by side. They move along by themselves until someone is among them. */
export function NewsCard({ news, stories, active, onOpen }: { news: Loaded<NewsItem[]>; /** The same, with their pictures. */ stories: NewsItem[] | null; active: boolean; onOpen: (item: NewsItem) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const loaded = !!news.data?.length;
  useEffect(() => {
    if (!loaded || !active) return;
    const timer = setInterval(() => {
      const el = row.current;
      if (!el || document.hidden || el.contains(document.activeElement)) return;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      el.scrollTo({ left: end ? 0 : el.scrollLeft + el.clientWidth + 20, behavior: end ? 'auto' : 'smooth' });
    }, STORY_MILLIS);
    return () => clearInterval(timer);
  }, [loaded, active]);
  if (!news.data) return <section className="card news"><Waiting of={news} what="the news" /></section>;
  if (!loaded || !stories) return <section className="card news"><div className="waiting">No stories just now.</div></section>;
  return (
    <section className="news" ref={row} data-scroll>
      {stories.map((item) => (
        <Button key={item.id} className="card story" onClick={() => onOpen(item)}>
          <Picture src={item.thumbnail} className="shot" />
          <span className="words"><span className="sub">{item.src} · {item.time}</span><b>{item.title}</b></span>
        </Button>
      ))}
    </section>
  );
}
