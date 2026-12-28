import { useState, useEffect, useRef, useCallback } from 'react';
import { useNews } from '../hooks/useData';
import { useThumbnails } from '../hooks/useThumbnails';
import Picture from './Picture';
import { fetchNewsDetails } from '../api';
import type { Theme, NewsItem } from '../types';

interface NewsWidgetProps {
  topics: string[] | undefined;
  ready: boolean;
  theme: Theme;
  flat?: boolean;
}

const SCROLL_PX_PER_FRAME = 0.6;   // ~36 px/s at 60fps
const PAUSE_MS             = 3_000;
const REFRESH_INTERVAL_MS  = 60 * 60 * 1_000;

function formatPublishedAt(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  });
}

function NewsModal({ item, theme, onClose }: { item: NewsItem; theme: Theme; onClose: () => void }) {
  const [details, setDetails] = useState<{ body: string | null; incipit: string | null; thumbnail: string | null; originalUrl: string | null } | null>(null);
  const [bodyLoading, setBodyLoading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!item.uuid) return;
    setBodyLoading(true);
    fetchNewsDetails(item.uuid)
      .then(d => setDetails({ body: d.body, incipit: d.incipit, thumbnail: d.thumbnail, originalUrl: d.original_url }))
      .catch(() => setDetails(null))
      .finally(() => setBodyLoading(false));
  }, [item.uuid]);

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 24, animation: 'modalFadeIn 0.18s ease-out',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: theme.glassBg,
          backdropFilter: 'blur(32px) saturate(180%)',
          WebkitBackdropFilter: 'blur(32px) saturate(180%)',
          border: `1px solid ${theme.glassBorder}`,
          borderRadius: 20, overflow: 'hidden', maxWidth: 780, width: '100%',
          maxHeight: '80vh', display: 'flex', flexDirection: 'column',
          boxShadow: '0 24px 64px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.3)',
          animation: 'modalSlideIn 0.2s ease-out', position: 'relative',
        }}
      >
        <button
          onClick={onClose}
          style={{
            position: 'absolute', top: 16, right: 16, zIndex: 10,
            background: theme.chip, border: `1px solid ${theme.glassBorder}`,
            borderRadius: 999, width: 28, height: 28, cursor: 'pointer',
            color: theme.sub, fontSize: 14, fontWeight: 700,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >✕</button>

        {/* Thumbnail */}
        <Picture src={details?.thumbnail ?? item.thumbnail}
          style={{ flexShrink: 0, width: '100%', height: 260, objectFit: 'cover', display: 'block' }} />

        {/* Fixed header */}
        <div style={{ flexShrink: 0, padding: '20px 28px 0' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
            <span style={{
              fontSize: 11, fontWeight: 700, letterSpacing: 0.8, color: theme.accent,
              background: `${theme.accent}22`, padding: '3px 10px', borderRadius: 999,
            }}>{item.src}</span>
            <span style={{ fontSize: 11, color: theme.sub, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>
              {item.category}
            </span>
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, color: theme.text, lineHeight: 1.35, marginBottom: 8 }}>
            {item.title}
          </div>
          <div style={{ fontSize: 12, color: theme.sub, marginBottom: 16 }}>
            {formatPublishedAt(item.published_at)}
          </div>
        </div>

        {/* Scrollable body preview */}
        {item.uuid && (
          <div style={{
            flex: 1, minHeight: 0, overflowY: 'auto', margin: '0 28px 20px',
            borderTop: `1px solid ${theme.glassBorder}`,
            background: '#fff', borderRadius: 10, padding: 14,
          }}>
            {bodyLoading ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#666', fontSize: 13 }}>
                <div style={{
                  width: 14, height: 14, borderRadius: '50%', flexShrink: 0,
                  border: `2px solid ${theme.accent}44`, borderTopColor: theme.accent,
                  animation: 'spin 0.75s linear infinite',
                }} />
                Loading preview…
              </div>
            ) : details?.body ? (
              <p style={{ fontSize: 13, color: '#111', lineHeight: 1.65, margin: 0 }}>{details.body}</p>
            ) : details?.incipit ? (
              <p style={{ fontSize: 13, color: '#111', lineHeight: 1.65, margin: 0 }}>{details.incipit}</p>
            ) : (
              <p style={{ fontSize: 13, color: '#666', margin: 0 }}>No preview available.</p>
            )}
          </div>
        )}

        {/* Fixed footer */}
        <div style={{ flexShrink: 0, padding: '0 28px 28px' }}>
          <button
            onClick={() => window.open(details?.originalUrl ?? item.url, '_blank', 'noopener,noreferrer')}
            style={{
              background: theme.accent, color: '#fff', border: 'none',
              borderRadius: 10, padding: '10px 20px', fontSize: 13, fontWeight: 700,
              cursor: 'pointer', letterSpacing: 0.3,
            }}
          >Read Full Article →</button>
        </div>
      </div>
    </div>
  );
}

function NewsRow({ item, theme, onClick }: { item: NewsItem; theme: Theme; onClick: () => void }) {
  return (
    <div
      onClick={onClick}
      style={{
        background: theme.chip, borderRadius: 10, padding: '10px 12px',
        borderLeft: `3px solid ${theme.accent}`, marginBottom: 8, cursor: 'pointer',
        display: 'flex', gap: 12, alignItems: 'center',
      }}
    >
      <Picture src={item.thumbnail} style={{ flexShrink: 0, width: 96, height: 60, objectFit: 'cover', borderRadius: 8 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={{
            fontSize: 10, fontWeight: 700, letterSpacing: 0.8, color: theme.accent,
            background: `${theme.accent}22`, padding: '1px 6px', borderRadius: 999,
          }}>{item.src}</span>
          <span style={{ fontSize: 10, color: theme.sub, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>
            {item.category}
          </span>
        </div>
        <span style={{ fontSize: 10, color: theme.sub }}>{item.time}</span>
      </div>
      <div style={{
        fontSize: 13, fontWeight: 600, color: theme.text, lineHeight: 1.4,
        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
      } as React.CSSProperties}>
        {item.title}
      </div>
      </div>
    </div>
  );
}

export default function NewsWidget({ theme, topics, ready, flat = false }: NewsWidgetProps) {
  const { data, loading, error, refresh } = useNews(topics, ready);
  const news = useThumbnails(data) ?? data;
  const [selected, setSelected] = useState<NewsItem | null>(null);

  const scrollEl   = useRef<HTMLDivElement>(null);
  const raf        = useRef<number | null>(null);
  const pauseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Stored in a ref so the recursive timeout always calls the latest version
  const startScrollFn = useRef<() => void>(() => {});

  useEffect(() => {
    function startScroll() {
      if (raf.current != null)        { cancelAnimationFrame(raf.current); raf.current = null; }
      if (pauseTimer.current != null) { clearTimeout(pauseTimer.current); pauseTimer.current = null; }

      const tick = () => {
        const el = scrollEl.current;
        if (!el) return;

        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          // Hit the bottom — wait, then snap to top and restart
          pauseTimer.current = setTimeout(() => {
            if (scrollEl.current) scrollEl.current.scrollTop = 0;
            startScroll();
          }, PAUSE_MS);
          return;
        }

        el.scrollTop += SCROLL_PX_PER_FRAME;
        raf.current = requestAnimationFrame(tick);
      };

      raf.current = requestAnimationFrame(tick);
    }
    startScrollFn.current = startScroll;
  }, []);

  // Start / restart whenever data arrives or changes
  useEffect(() => {
    if (!loading && !error && news.length > 0) {
      if (scrollEl.current) scrollEl.current.scrollTop = 0;
      startScrollFn.current();
    }
    return () => {
      if (raf.current != null)        { cancelAnimationFrame(raf.current); raf.current = null; }
      if (pauseTimer.current != null) { clearTimeout(pauseTimer.current); pauseTimer.current = null; }
    };
  }, [loading, error, news.length]);

  // 60-minute background refresh
  useEffect(() => {
    const id = setInterval(refresh, REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  // User grabbed the scroll list — pause 3 s then resume
  const onUserScroll = useCallback(() => {
    if (raf.current != null)        { cancelAnimationFrame(raf.current); raf.current = null; }
    if (pauseTimer.current != null) { clearTimeout(pauseTimer.current); pauseTimer.current = null; }
    pauseTimer.current = setTimeout(() => startScrollFn.current(), PAUSE_MS);
  }, []);

  const glassBg = flat
    ? (theme.name === 'night' ? 'rgba(20,18,40,0.22)' : 'rgba(255,255,255,0.18)')
    : theme.glassBg;

  return (
    <>
      <style>{`
        @keyframes modalFadeIn  { from { opacity: 0 } to { opacity: 1 } }
        @keyframes modalSlideIn { from { opacity: 0; transform: translateY(16px) scale(0.97) } to { opacity: 1; transform: none } }
        @keyframes spin         { to { transform: rotate(360deg) } }
        #news-scroll::-webkit-scrollbar { display: none; }
      `}</style>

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
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexShrink: 0 }}>
          <div>
            <div style={{ fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', fontWeight: 700, color: theme.sub }}>Top Stories</div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>News</div>
          </div>
          <button
            onClick={refresh}
            disabled={loading}
            style={{
              background: theme.chip, border: `1px solid ${theme.glassBorder}`,
              borderRadius: 999, padding: '4px 12px', fontSize: 11, fontWeight: 600,
              cursor: loading ? 'default' : 'pointer', color: theme.text,
              opacity: loading ? 0.5 : 1,
            }}
          >
            {loading ? '…' : '↻ Refresh'}
          </button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
          {loading ? (
            <div style={{
              position: 'absolute', inset: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              gap: 10, color: theme.sub, fontSize: 13,
            }}>
              <div style={{
                width: 18, height: 18, borderRadius: '50%',
                border: `2px solid ${theme.accent}44`, borderTopColor: theme.accent,
                animation: 'spin 0.75s linear infinite', flexShrink: 0,
              }} />
              Loading stories…
            </div>
          ) : error ? (
            <div style={{
              position: 'absolute', inset: 0,
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              gap: 10, color: theme.sub, fontSize: 13, textAlign: 'center', padding: '0 12px',
            }}>
              <span style={{ color: theme.text, fontWeight: 600 }}>Couldn't load stories</span>
              <span style={{ fontSize: 11 }}>Check the server logs for details.</span>
              <button onClick={refresh} style={{
                background: theme.chip, border: `1px solid ${theme.glassBorder}`,
                borderRadius: 999, padding: '5px 14px', fontSize: 11, fontWeight: 600,
                cursor: 'pointer', color: theme.text, marginTop: 2,
              }}>↻ Retry</button>
            </div>
          ) : news.length === 0 ? (
            <div style={{
              position: 'absolute', inset: 0,
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              gap: 10, color: theme.sub, fontSize: 13,
            }}>
              <span>No stories available</span>
              <button onClick={refresh} style={{
                background: theme.chip, border: `1px solid ${theme.glassBorder}`,
                borderRadius: 999, padding: '5px 14px', fontSize: 11, fontWeight: 600,
                cursor: 'pointer', color: theme.text,
              }}>↻ Refresh</button>
            </div>
          ) : (
            <div
              id="news-scroll"
              ref={scrollEl}
              onWheel={onUserScroll}
              onTouchStart={onUserScroll}
              style={{ height: '100%', overflowY: 'scroll', scrollbarWidth: 'none' }}
            >
              {news.map(item => (
                <NewsRow key={item.id} item={item} theme={theme} onClick={() => setSelected(item)} />
              ))}
            </div>
          )}
        </div>
      </div>

      {selected && (
        <NewsModal item={selected} theme={theme} onClose={() => setSelected(null)} />
      )}
    </>
  );
}
