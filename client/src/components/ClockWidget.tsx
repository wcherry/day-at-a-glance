import { useFitText } from '../hooks/useFitText';
import { useNow } from '../hooks/usePolled';
import type { Theme } from '../types';
import { fmtClock } from '../utils';

const SIZE = 140, LINE = 0.9;

interface ClockWidgetProps {
  theme: Theme;
  fmt: '12h' | '24h';
  flat?: boolean;
}

export default function ClockWidget({ theme, fmt, flat = false }: ClockWidgetProps) {
  const now = useNow(), time = fmtClock(now, fmt);
  const { box, text } = useFitText(SIZE, 32, time);

  const glassBg = flat
    ? (theme.name === 'night' ? 'rgba(20,18,40,0.22)' : 'rgba(255,255,255,0.18)')
    : theme.glassBg;

  const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div id="widget-clock" style={{
      background: glassBg,
      backdropFilter: flat ? 'blur(18px) saturate(140%)' : 'blur(24px) saturate(160%)',
      WebkitBackdropFilter: flat ? 'blur(18px) saturate(140%)' : 'blur(24px) saturate(160%)',
      border: flat ? 'none' : `1px solid ${theme.glassBorder}`,
      borderRadius: 24, padding: 20,
      boxShadow: flat ? 'none' : '0 8px 28px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.4)',
      color: theme.text, height: '100%', display: 'flex', flexDirection: 'column',
      justifyContent: 'center', overflow: 'hidden', position: 'relative', containerType: 'inline-size',
    }}>
      {/* As tall as the largest time needs, or less if the card is short. */}
      <div ref={box} style={{ flex: `0 1 ${SIZE * LINE}px`, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div ref={text} style={{ fontFamily: "'Instrument Serif', serif", lineHeight: LINE, letterSpacing: '-0.036em', whiteSpace: 'nowrap' }}>
          {time}
        </div>
      </div>
      <div style={{ flexShrink: 0, textAlign: 'center', whiteSpace: 'nowrap', fontSize: 'min(26px, 7.2cqw)', color: theme.sub, marginTop: 6 }}>{dateStr}</div>
    </div>
  );
}
