import { useRef, useState, type FormEvent } from 'react';
import { findPlaces } from '../api';
import type { Place, Theme } from '../types';

/** Where the weather is for: a city, or null for wherever the browser says it is. */
export default function CityPicker({ place, onChange, theme }: { place: Place | null; onChange: (place: Place | null) => void; theme: Theme }) {
  const [text, setText] = useState('');
  const [found, setFound] = useState<Place[]>([]);
  const [status, setStatus] = useState('');
  const latest = useRef(0);

  const done = (chosen: Place | null) => {
    latest.current++;
    setText('');
    setFound([]);
    setStatus('');
    onChange(chosen);
  };

  const search = async (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 2) return;
    // Only the newest search counts.
    const mine = ++latest.current;
    setFound([]);
    setStatus('Looking…');
    try {
      const places = await findPlaces(text.trim());
      if (mine !== latest.current) return;
      setFound(places);
      setStatus(places.length ? '' : 'No US city by that name.');
    } catch (err) {
      console.error('Failed to find a city', err);
      if (mine === latest.current) setStatus('Couldn’t look that up. Try again in a moment.');
    }
  };

  const button: React.CSSProperties = {
    padding: '4px 10px', borderRadius: 999, border: `1px solid ${theme.glassBorder}`,
    background: theme.chip, color: theme.text, fontSize: 11, fontWeight: 600, cursor: 'pointer',
  };

  return (
    <div id="weather-city">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '4px 0 8px' }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: theme.text }}>{place ? place.name : 'Your current location'}</span>
        {place && <button type="button" onClick={() => done(null)} style={button}>Use my location</button>}
      </div>
      <form onSubmit={e => void search(e)} style={{ display: 'flex', gap: 6 }}>
        <input value={text} onChange={e => setText(e.target.value)} aria-label="City" placeholder="US city, such as Portland, ME" spellCheck={false}
          style={{ flex: 1, minWidth: 0, background: theme.chip, border: `1px solid ${theme.glassBorder}`, borderRadius: 8, padding: '7px 10px', fontSize: 12, color: theme.text, outline: 'none' }} />
        <button type="submit" style={button}>Search</button>
      </form>
      <div role="status" style={{ fontSize: 11, color: theme.sub, padding: status ? '6px 0 0' : 0 }}>{status}</div>
      {found.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 8 }}>
          {found.map(p => <button type="button" key={`${p.lat},${p.lon}`} onClick={() => done(p)} style={button}>{p.name}</button>)}
        </div>
      )}
    </div>
  );
}
