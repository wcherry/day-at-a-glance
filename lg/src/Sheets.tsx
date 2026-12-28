import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import QRCode from 'react-qr-code';
import { fetchNewsDetails, fetchNewsTopics, type NewsDetails } from '../../client/src/api';
import Picture from '../../client/src/components/Picture';
import type { Synced } from '../../client/src/hooks/useSettings';
import { toggleTopic, topicLabel } from '../../client/src/topics';
import type { CalendarDay, GalleryItem, NewsItem } from '../../client/src/types';
import { Event } from './Cards';
import { usePolled } from './data';
import { isOver } from './model';
import { findPlaces } from './places';
import { useKeys, useRemote } from './remote';
import { next, type Place, type Settings } from './settings';
import { Button } from './ui';

/** Something to read, over the dashboard. Up and down scroll it; Back or OK closes it. */
function Reader({ title, sub, active, onClose, aside, children }: { title: string; sub: string; active: boolean; onClose: () => void; aside?: ReactNode; children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null);
  useKeys(active, (key) => {
    if (key === 'back' || key === 'ok') onClose();
    else if (key === 'up' || key === 'down') body.current?.scrollBy({ top: key === 'up' ? -300 : 300, behavior: 'smooth' });
  });
  return (
    <main className="sheet" onClick={onClose}>
      <div className="panel">
        <p className="sub">{sub}</p>
        <h1>{title}</h1>
        <div className="columns"><div className="body" ref={body}>{children}</div>{aside}</div>
      </div>
    </main>
  );
}

export function DaySheet({ day, today, settings, now, active, onClose }: { day: CalendarDay; today: boolean; settings: Settings; now: Date; active: boolean; onClose: () => void }) {
  return (
    <Reader title={`${day.dayName}, ${day.month} ${day.date}`} sub={today ? 'Today' : 'Schedule'} active={active} onClose={onClose}>
      {day.events.length ? day.events.map((e, i) => <Event key={i} event={e} settings={settings} over={today && isOver(e, now)} full />) : <p>Nothing planned.</p>}
    </Reader>
  );
}

export function StorySheet({ item, active, onClose }: { item: NewsItem; active: boolean; onClose: () => void }) {
  const [details, setDetails] = useState<NewsDetails | 'loading' | null>(item.uuid ? 'loading' : null);
  useEffect(() => {
    let live = true;
    if (item.uuid) fetchNewsDetails(item.uuid).then((d) => { if (live) setDetails(d); }, () => { if (live) setDetails(null); });
    return () => { live = false; };
  }, [item]);
  const read = details !== 'loading' ? details : null, url = read?.original_url ?? item.url;
  return (
    <Reader title={item.title} sub={`${item.src} · ${item.time}`} active={active} onClose={onClose}
      aside={url && <div className="link"><div className="qr"><QRCode value={url} size={220} /></div><span className="sub">Read it on your phone</span></div>}>
      <Picture src={read?.thumbnail ?? item.thumbnail} className="photo" />
      {details === 'loading' ? <p className="sub">Loading…</p> : <p>{read?.body ?? read?.incipit ?? 'No preview available.'}</p>}
    </Reader>
  );
}

export function PlaceSheet({ server, active, onDone, onClose }: { server: string; active: boolean; onDone: (place: Place) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const [found, setFound] = useState<Place[] | null>(null);
  const [status, setStatus] = useState('');
  useRemote(onClose, active);
  const search = async (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 2) return;
    setFound(null);
    setStatus('Looking…');
    try {
      const places = await findPlaces(server, text);
      setFound(places);
      setStatus(places.length ? '' : 'No US city by that name.');
    } catch { setStatus('Couldn’t look that up. Try again in a moment.'); }
  };
  return (
    <main className="sheet">
      <div className="panel">
        <h1>Weather for which city?</h1>
        <p className="sub">In the US. Add the state to narrow it down: “Portland, ME”.</p>
        <form className="entry" onSubmit={(e) => void search(e)}>
          <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="City" spellCheck={false} />
          <button className="pill" type="submit">Search</button>
        </form>
        <p className="sub">{status}</p>
        <div className="options">{found?.map((p) => <Button key={`${p.lat},${p.lon}`} className="option" onClick={() => onDone(p)}>{p.name}</Button>)}</div>
      </div>
    </main>
  );
}

/** The user's topics, on this TV and wherever else they are signed in. */
export function TopicsSheet({ synced, active, onClose }: { synced: Synced; active: boolean; onClose: () => void }) {
  const available = usePolled(fetchNewsTopics, ''), chosen = synced.settings?.newsTopics;
  useRemote(onClose, active);
  const failed = chosen ? available.failed : synced.ready;
  return (
    <main className="sheet"><div className="panel">
      <h1>News topics</h1>
      {available.data && chosen ? <>
        <p className="sub">{synced.error || `${chosen.map(topicLabel).join(', ')}. Choose up to ${available.data.max}, shared with your phone and computer.`}</p>
        <div className="options scrolls" data-scroll>
          {available.data.topics.map((topic, i) => (
            <Button key={topic} first={!i} className="option" onClick={() => {
              const next = toggleTopic(chosen, topic, available.data!.max);
              if (next !== chosen) synced.change({ newsTopics: next });
            }}><span>{topicLabel(topic)}</span><span className="sub">{chosen.includes(topic) ? '✓' : ''}</span></Button>
          ))}
        </div>
      </> : <p className="sub">{failed ? 'Couldn’t load your topics. Trying again…' : 'Loading…'}</p>}
    </div></main>
  );
}

const THEMES = { auto: 'By time of day', morning: 'Morning', day: 'Day', evening: 'Evening', night: 'Night' } as const;
export type ThemeName = Exclude<keyof typeof THEMES, 'auto'>;

export function SettingsSheet({ settings, themeNow, topics, gallery, email, active, onTopics, onChange, onPlace, onRemove, onClose }: {
  settings: Settings; gallery: GalleryItem[]; email: string; active: boolean;
  themeNow: ThemeName; topics: string[] | undefined; onTopics: () => void;
  onChange: (change: Partial<Settings>) => void; onPlace: () => void; onRemove: () => void; onClose: () => void;
}) {
  const [asking, setAsking] = useState(false);
  useRemote(() => { if (asking) setAsking(false); else onClose(); }, active);
  if (asking) {
    return (
      <main className="sheet"><div className="panel">
        <h1>Remove this TV?</h1>
        <p>It will be signed out. To use it again you’ll need to scan its code.</p>
        <div className="buttons"><Button first onClick={() => setAsking(false)}>Keep</Button><Button onClick={onRemove}>Remove</Button></div>
      </div></main>
    );
  }
  const themes = Object.keys(THEMES) as Array<keyof typeof THEMES>;
  const rows: Array<[string, string, () => void]> = [
    ['Weather location', settings.place?.name ?? 'Not set', onPlace],
    ['News topics', topics?.map(topicLabel).join(', ') ?? '', onTopics],
    ['Size', settings.size === 'compact' ? 'Compact' : 'Standard', () => onChange({ size: next(['standard', 'compact'], settings.size) })],
    ['Temperature', `°${settings.units}`, () => onChange({ units: next(['F', 'C'], settings.units) })],
    ['Clock', settings.fmt === '12h' ? '12-hour' : '24-hour', () => onChange({ fmt: next(['12h', '24h'], settings.fmt) })],
    ['Colors', settings.theme === 'auto' ? `${THEMES.auto} (now ${THEMES[themeNow]})` : THEMES[settings.theme], () => onChange({ theme: next(themes, settings.theme) })],
    ['Background', gallery.find((g) => g.id === settings.photoId)?.label ?? '—', () => { if (gallery.length) onChange({ photoId: next(gallery.map((g) => g.id), settings.photoId) }); }],
    ['Moving background', settings.motion ? 'On' : 'Off', () => onChange({ motion: !settings.motion })],
    ['Remove this TV', email, () => setAsking(true)],
  ];
  return (
    <main className="sheet"><div className="panel">
      <h1>Settings</h1>
      <div className="options">
        {rows.map(([name, value, act], i) => <Button key={name} first={!i} className="option" onClick={act}><span>{name}</span><span className="sub">{value}</span></Button>)}
      </div>
      <p className="sub">Day at a Glance for LG {__VERSION__}. After 30 minutes without the remote, the TV’s screensaver may start.</p>
    </div></main>
  );
}
