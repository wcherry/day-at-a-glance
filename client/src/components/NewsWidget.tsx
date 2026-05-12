import { useState, useEffect, useRef } from 'react';
import { useNews } from '../hooks/useData';
import type { Theme, NewsItem } from '../types';

interface NewsWidgetProps {
  theme: Theme;
  flat?: boolean;
}

function NewsRow({ item, theme }: { item: NewsItem; theme: Theme }) {
  return (
    <div style={{
      background: theme.chip, borderRadius: 10, padding: '10px 12px',
      borderLeft: `3px solid ${theme.accent}`, marginBottom: 8,
      animation: 'newsRowIn 0.5s ease-out',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={{
            fontSize: 10, fontWeight: 700, letterSpacing: 0.8, color: theme.accent,
            background: `${theme.accent}22`, padding: '1px 6px', borderRadius: 999,
          }}>
            {item.src}
          </span>
          <span style={{ fontSize: 10, color: theme.sub, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>
            {item.category}
          </span>
        </div>
        <span style={{ fontSize: 10, color: theme.sub }}>{item.time}</span>
      </div>
      <div style={{
        fontSize: 13, fontWeight: 600, color: theme.text, lineHeight: 1.4,
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
      } as React.CSSProperties}>
        {item.title}
      </div>
    </div>
  );
}

export default function NewsWidget({ theme, flat = false }: NewsWidgetProps) {
  const news = useNews();
  const [start, setStart] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (paused || news.length === 0) return;
    timerRef.current = setInterval(() => {
      setStart(s => (s + 1) % Math.max(1, news.length - 2));
    }, 4500);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [paused, news.length]);

  const glassBg = flat
    ? (theme.name === 'night' ? 'rgba(20,18,40,0.22)' : 'rgba(255,255,255,0.18)')
    : theme.glassBg;

  const visible = news.slice(start, start + 3);

  return (
    <div id="widget-news" style={{
      background: glassBg,
      backdropFilter: flat ? 'blur(18px) saturate(140%)' : 'blur(24px) saturate(160%)',
      WebkitBackdropFilter: flat ? 'blur(18px) saturate(140%)' : 'blur(24px) saturate(160%)',
      border: flat ? 'none' : `1px solid ${theme.glassBorder}`,
      borderRadius: 24, padding: 20,
      boxShadow: flat ? 'none' : '0 8px 28px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.4)',
      color: theme.text, height: '100%', display: 'flex', flexDirection: 'column',
      overflow: 'hidden',
    }}>
      <style>{`
        @keyframes newsRowIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', fontWeight: 700, color: theme.sub }}>Top Stories</div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>News</div>
        </div>
        <button onClick={() => setPaused(p => !p)} style={{
          background: theme.chip, border: `1px solid ${theme.glassBorder}`,
          borderRadius: 999, padding: '4px 12px', fontSize: 11, fontWeight: 600,
          cursor: 'pointer', color: theme.text,
        }}>
          {paused ? '▶ Resume' : '⏸ Pause'}
        </button>
      </div>
      <div style={{ flex: 1, overflow: 'hidden' }}>
        {visible.map(item => <NewsRow key={item.id} item={item} theme={theme} />)}
      </div>
    </div>
  );
}
