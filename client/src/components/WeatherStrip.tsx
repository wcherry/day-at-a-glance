import type { Loaded } from '../hooks/usePolled';
import { useQuotes } from '../hooks/useQuotes';
import type { Theme, HourlyWeather, Weather, ThreeDayForecast, SyncedSettings } from '../types';
import { formatTemp, formatHour, fmtHours } from '../utils';
import Flip from './Flip';
import { Stale, Waiting } from './LoadState';
import QuoteFace from './QuoteFace';

interface WeatherStripProps {
  theme: Theme;
  units: 'F' | 'C';
  fmt: '12h' | '24h';
  flat?: boolean;
  settings: SyncedSettings | null;
  weather: Loaded<Weather>;
  onChooseCity: () => void;
}

export function WxGlyph({ cond, size = 48, theme }: { cond: string; size?: number; theme: Theme }) {
  const sunY = theme.name === 'night' ? '#e8d4ff' : '#ffd84a';
  const sunR = theme.name === 'night' ? '#a78bfa' : '#ff9a3a';
  const cloud = theme.name === 'night' ? '#cdc6e6' : '#ffffff';
  const drop = '#5ab8ff';
  const s = size;

  if (cond === 'sunny' || cond === 'clear') {
    return (
      <svg width={s} height={s} viewBox="0 0 100 100">
        <defs>
          <radialGradient id="sg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={sunY} />
            <stop offset="100%" stopColor={sunR} />
          </radialGradient>
        </defs>
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <rect key={a} x="48" y="6" width="4" height="14" rx="2" fill={sunR} transform={`rotate(${a} 50 50)`} opacity="0.85" />
        ))}
        <circle cx="50" cy="50" r="22" fill="url(#sg)" />
      </svg>
    );
  }
  if (cond === 'partly') {
    return (
      <svg width={s} height={s} viewBox="0 0 100 100">
        <circle cx="38" cy="40" r="18" fill={sunY} />
        <ellipse cx="62" cy="58" rx="28" ry="14" fill={cloud} />
        <ellipse cx="46" cy="62" rx="18" ry="10" fill={cloud} />
      </svg>
    );
  }
  if (cond === 'rain' || cond === 'showers') {
    return (
      <svg width={s} height={s} viewBox="0 0 100 100">
        <ellipse cx="50" cy="40" rx="30" ry="14" fill={cloud} />
        <ellipse cx="35" cy="46" rx="16" ry="9" fill={cloud} />
        <ellipse cx="68" cy="48" rx="14" ry="8" fill={cloud} opacity="0.9" />
        {[30, 45, 60, 75].map((x, i) => (
          <path key={i} d={`M${x} 62 q-2 6 0 12 q4 -2 0 -12`} fill={drop} opacity="0.85" />
        ))}
      </svg>
    );
  }
  if (cond === 'snow') {
    return (
      <svg width={s} height={s} viewBox="0 0 100 100">
        <ellipse cx="50" cy="40" rx="30" ry="14" fill={cloud} />
        <ellipse cx="35" cy="46" rx="16" ry="9" fill={cloud} />
        <ellipse cx="68" cy="48" rx="14" ry="8" fill={cloud} opacity="0.9" />
        {[[30, 68], [50, 76], [70, 68]].map(([x, y]) => (
          <g key={x} stroke={drop} strokeWidth="3" strokeLinecap="round">
            {[0, 60, 120].map(a => <line key={a} x1={x} y1={y - 8} x2={x} y2={y + 8} transform={`rotate(${a} ${x} ${y})`} />)}
          </g>
        ))}
      </svg>
    );
  }
  // Cloudy, or something this version doesn't know.
  return (
    <svg width={s} height={s} viewBox="0 0 100 100">
      <ellipse cx="55" cy="52" rx="32" ry="16" fill={cloud} />
      <ellipse cx="38" cy="58" rx="18" ry="11" fill={cloud} />
      <ellipse cx="70" cy="60" rx="16" ry="10" fill={cloud} opacity="0.85" />
    </svg>
  );
}

function HourCell({ h, theme, units, fmt, now }: {
  h: HourlyWeather; theme: Theme; units: 'F' | 'C'; fmt: '12h' | '24h'; now: boolean;
}) {
  const rainH = Math.max(2, Math.round((h.pop / 100) * 28));
  const isWet = h.pop >= 30;
  return (
    <div style={{
      flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
      padding: '10px 4px', borderRadius: 12,
      background: now ? theme.chip : 'transparent', minWidth: 0,
    }}>
      <div style={{ fontSize: 11, color: theme.sub, fontWeight: 600 }}>{now ? 'now' : formatHour(h.h, fmt)}</div>
      <WxGlyph cond={h.cond} size={26} theme={theme} />
      <div style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatTemp(h.f, units)}</div>
      <div style={{ height: 28, width: 14, display: 'flex', alignItems: 'flex-end' }}>
        {isWet ? <div style={{ width: 6, height: rainH, background: 'linear-gradient(180deg, #6bb6ff, #2a7ac8)', borderRadius: 3, margin: '0 auto' }} /> : null}
      </div>
      <div style={{ fontSize: 10, color: isWet ? '#2a7ac8' : 'transparent', fontWeight: 600 }}>{h.pop}%</div>
    </div>
  );
}

export default function WeatherStrip({ theme, units, fmt, flat = false, settings, weather, onChooseCity }: WeatherStripProps) {
  const w = weather.data;
  const { ready, quote, turn, flip } = useQuotes(settings);

  const glassBg = flat
    ? (theme.name === 'night' ? 'rgba(20,18,40,0.22)' : 'rgba(255,255,255,0.18)')
    : theme.glassBg;

  const labelStyle: React.CSSProperties = {
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    fontWeight: 700,
    color: theme.sub,
  };

  if (!w) {
    return (
      <div id="widget-weather" style={{ height: '100%', display: 'flex', background: glassBg, borderRadius: 20, backdropFilter: 'blur(24px)' }}>
        <Waiting of={weather} what="the weather" theme={theme}>
          <button onClick={onChooseCity} style={{
            padding: '6px 14px', borderRadius: 999, border: `1px solid ${theme.glassBorder}`,
            background: theme.chip, color: theme.text, fontSize: 12, fontWeight: 600, cursor: 'pointer',
          }}>Choose a city</button>
        </Waiting>
      </div>
    );
  }

  const card: React.CSSProperties = {
    background: glassBg,
    backdropFilter: flat ? 'blur(18px) saturate(140%)' : 'blur(24px) saturate(160%)',
    WebkitBackdropFilter: flat ? 'blur(18px) saturate(140%)' : 'blur(24px) saturate(160%)',
    border: flat ? 'none' : `1px solid ${theme.glassBorder}`,
    borderRadius: 20,
    padding: 20,
    boxShadow: flat ? 'none' : '0 8px 28px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.4)',
    color: theme.text,
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  };

  const summary = (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'baseline' }}>
        <span style={labelStyle}>{w.location}</span>
        <span style={{ fontSize: 12, color: theme.sub, textTransform: 'capitalize' }}>
          {w.condition} · feels {formatTemp(w.feelsLikeF, units)} · humidity {w.humidity}% · wind {w.wind} mph
          {w.sunrise != null && ` · sunrise ${fmtHours(w.sunrise, fmt)}`}
          {w.sunset != null && ` · sunset ${fmtHours(w.sunset, fmt)}`}
          {w.alerts === null && ' · alerts unavailable'}
        </span>
        <Stale of={weather} what="the weather" theme={theme} />
      </div>
    </div>
  );
  const temperature = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <WxGlyph cond={w.condition} size={108} theme={theme} />
      <div>
        <div style={{ fontFamily: "'Instrument Serif', serif", fontSize: 140, lineHeight: 0.85, letterSpacing: -3, fontWeight: 400, color: theme.text }}>
          {formatTemp(w.nowF, units)}
        </div>
        <div style={{ display: 'flex', gap: 14, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
          <span style={{ fontSize: 16 }}>
            <span style={{ color: theme.sub, fontSize: 11, letterSpacing: 1, fontWeight: 700, marginRight: 4 }}>HIGH</span>
            <span style={{ fontFamily: "'Instrument Serif', serif", fontSize: 28 }}>{formatTemp(w.highF, units)}</span>
          </span>
          <span style={{ fontSize: 16 }}>
            <span style={{ color: theme.sub, fontSize: 11, letterSpacing: 1, fontWeight: 700, marginRight: 4 }}>LOW</span>
            <span style={{ fontFamily: "'Instrument Serif', serif", fontSize: 28, opacity: 0.7 }}>{formatTemp(w.lowF, units)}</span>
          </span>
        </div>
      </div>
    </div>
  );
  const forecast = (
    <>
      {/* Center: hourly strip */}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4, alignSelf: 'stretch', padding: '8px 0' }}>
        {(() => {
          const currentHour = new Date().getHours();
          const strip = w.hourly.slice(0, 12);
          const nowIdx = strip.findIndex(h => h.h === currentHour);
          return strip.map((h, i) => (
            <HourCell key={i} h={h} theme={theme} units={units} fmt={fmt} now={i === (nowIdx >= 0 ? nowIdx : 0)} />
          ));
        })()}
      </div>
      {/* Right: 3-day */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 130, paddingLeft: 18, alignSelf: 'stretch', justifyContent: 'center', borderLeft: `1px solid ${theme.glassBorder}` }}>
        <div style={{ ...labelStyle, marginBottom: 2 }}>Next 3 days</div>
        {w.threeDay.map((d: ThreeDayForecast) => (
          <div key={d.day} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 700, width: 28, color: theme.sub }}>{d.day}</span>
            <WxGlyph cond={d.cond} size={22} theme={theme} />
            <span style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums', marginLeft: 'auto' }}>
              <span style={{ fontWeight: 600 }}>{formatTemp(d.highF, units)}</span>
              <span style={{ opacity: 0.55, marginLeft: 4 }}>{formatTemp(d.lowF, units)}</span>
            </span>
          </div>
        ))}
      </div>
    </>
  );

  if (!ready) {
    return (
      <div id="widget-weather" style={card}>
        {summary}
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 28, flex: 1, alignItems: 'center', minHeight: 0 }}>
          {temperature}
          {forecast}
        </div>
      </div>
    );
  }

  // The temperature stays, and the rest shares its place with the quotes.
  return (
    <div id="widget-weather" style={{ display: 'flex', gap: 14, height: '100%' }}>
      <div style={{ ...card, flex: 'none', justifyContent: 'center' }}>{temperature}</div>
      <Flip side={quote ? `quote ${turn}` : 'weather'} style={{ ...card, flex: 1, minWidth: 0, position: 'relative' }}>
        <button onClick={flip} aria-label={quote ? 'Show the forecast' : 'Show a quote'} style={{
          position: 'absolute', inset: 0, zIndex: 1, background: 'none', border: 'none', borderRadius: 20, cursor: 'pointer',
        }} />
        {quote ? <QuoteFace quote={quote} theme={theme} /> : (
          <>
            {summary}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 28, flex: 1, alignItems: 'center', minHeight: 0 }}>{forecast}</div>
          </>
        )}
      </Flip>
    </div>
  );
}
