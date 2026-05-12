import { useState, useEffect } from 'react';
import { useAlarms, useNotifications } from '../hooks/useData';
import type { Theme } from '../types';
import { fmtClock } from '../utils';

interface ClockWithIconsProps {
  theme: Theme;
  fmt: '12h' | '24h';
  flat?: boolean;
}

function AlarmIcon({ count, theme, active, onClick }: {
  count: number; theme: Theme; active: boolean; onClick: () => void;
}) {
  return (
    <div onClick={onClick} style={{ position: 'relative', cursor: 'pointer', opacity: active ? 1 : 0.6 }}>
      <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={theme.text} strokeWidth={1.8} strokeLinecap="round">
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4l2.5 2.5" />
        <path d="M6.5 4.5L4 7M17.5 4.5L20 7" />
      </svg>
      {count > 0 && (
        <span style={{
          position: 'absolute', top: -4, right: -4,
          background: theme.accent, color: '#fff',
          fontSize: 9, fontWeight: 700, borderRadius: '50%',
          width: 14, height: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>{count}</span>
      )}
    </div>
  );
}

function BellIcon({ count, theme, active, onClick }: {
  count: number; theme: Theme; active: boolean; onClick: () => void;
}) {
  return (
    <div onClick={onClick} style={{ position: 'relative', cursor: 'pointer', opacity: active ? 1 : 0.6 }}>
      <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={theme.text} strokeWidth={1.8} strokeLinecap="round">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
      {count > 0 && (
        <span style={{
          position: 'absolute', top: -4, right: -4,
          background: theme.accent, color: '#fff',
          fontSize: 9, fontWeight: 700, borderRadius: '50%',
          width: 14, height: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>{count}</span>
      )}
    </div>
  );
}

export default function ClockWithIcons({ theme, fmt, flat = false }: ClockWithIconsProps) {
  const alarms = useAlarms();
  const notifications = useNotifications();
  const [now, setNow] = useState(new Date());
  const [panel, setPanel] = useState<'alarms' | 'notifications' | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const glassBg = flat
    ? (theme.name === 'night' ? 'rgba(20,18,40,0.22)' : 'rgba(255,255,255,0.18)')
    : theme.glassBg;

  const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const enabledAlarms = alarms.filter(a => a.enabled).length;

  const togglePanel = (p: 'alarms' | 'notifications') => {
    setPanel(prev => prev === p ? null : p);
  };

  return (
    <div id="widget-clock" style={{
      background: glassBg,
      backdropFilter: flat ? 'blur(18px) saturate(140%)' : 'blur(24px) saturate(160%)',
      WebkitBackdropFilter: flat ? 'blur(18px) saturate(140%)' : 'blur(24px) saturate(160%)',
      border: flat ? 'none' : `1px solid ${theme.glassBorder}`,
      borderRadius: 24, padding: 20,
      boxShadow: flat ? 'none' : '0 8px 28px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.4)',
      color: theme.text, height: '100%', display: 'flex', flexDirection: 'column',
      justifyContent: 'center', overflow: 'hidden', position: 'relative',
    }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontFamily: "'Instrument Serif', serif", fontSize: 140, lineHeight: 0.9, letterSpacing: -5 }}>
          {fmtClock(now, fmt)}
        </div>
        <div style={{ fontSize: 26, color: theme.sub, marginTop: 6 }}>{dateStr}</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 24, marginTop: 20 }}>
        <AlarmIcon
          count={enabledAlarms}
          theme={theme}
          active={panel === 'alarms'}
          onClick={() => togglePanel('alarms')}
        />
        <BellIcon
          count={notifications.length}
          theme={theme}
          active={panel === 'notifications'}
          onClick={() => togglePanel('notifications')}
        />
      </div>
      {panel && (
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0,
          background: theme.name === 'night' ? 'rgba(20,18,40,0.95)' : 'rgba(255,255,255,0.95)',
          backdropFilter: 'blur(20px)',
          borderRadius: '0 0 24px 24px',
          padding: '12px 16px',
          maxHeight: '60%', overflowY: 'auto',
        }}>
          {panel === 'alarms' && alarms.map(a => (
            <div key={a.id} style={{
              display: 'flex', justifyContent: 'space-between',
              padding: '6px 0', borderBottom: `1px solid ${theme.glassBorder}`,
              opacity: a.enabled ? 1 : 0.4,
            }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: theme.text }}>{a.time}</span>
              <span style={{ fontSize: 12, color: theme.sub }}>{a.label}</span>
            </div>
          ))}
          {panel === 'notifications' && notifications.map(n => (
            <div key={n.id} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '6px 0', borderBottom: `1px solid ${theme.glassBorder}`,
            }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: theme.text }}>{n.title}</div>
                <div style={{ fontSize: 10, color: theme.sub }}>{n.src} · {n.time}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
