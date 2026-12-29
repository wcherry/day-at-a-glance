import type { Theme, GalleryItem, TempUnit, TimeFormat, ThemeOverride, CalendarMode, Place } from '../types';
import type { Synced } from '../hooks/useSettings';
import CityPicker from './CityPicker';
import QuoteSettings from './QuoteSettings';
import TopicPicker from './TopicPicker';
import { VERSION_LABEL } from '../version';

interface Tweaks {
  place: Place | null;
  units: TempUnit;
  fmt: TimeFormat;
  photoId: string;
  fxZoom: boolean;
  fxPan: boolean;
  fxTint: boolean;
  intensity: number;
  themeOverride: ThemeOverride;
  calendarMode: CalendarMode;
  colorOverdue: string;
  colorImportant: string;
  colorNormal: string;
}

interface TweaksPanelProps {
  tweaks: Tweaks;
  onTweakChange: <K extends keyof Tweaks>(key: K, value: Tweaks[K]) => void;
  gallery: GalleryItem[];
  theme: Theme;
  synced: Synced;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function TweaksPanel({ tweaks, onTweakChange, gallery, theme, synced, open, onOpenChange }: TweaksPanelProps) {
  const row = (label: string, children: React.ReactNode) => (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '8px 0', borderBottom: `1px solid ${theme.glassBorder}`,
    }}>
      <span style={{ fontSize: 12, color: theme.text, fontWeight: 500 }}>{label}</span>
      <div style={{ display: 'flex', gap: 4 }}>{children}</div>
    </div>
  );

  const radio = <K extends keyof Tweaks>(key: K, val: Tweaks[K], label: string) => {
    const active = tweaks[key] === val;
    return (
      <button key={String(val)} onClick={() => onTweakChange(key, val)} style={{
        padding: '4px 10px', borderRadius: 999, border: `1px solid ${theme.glassBorder}`,
        background: active ? theme.accent : theme.chip,
        color: active ? '#fff' : theme.text,
        fontSize: 11, fontWeight: 600, cursor: 'pointer',
      }}>{label}</button>
    );
  };

  const panelBg = theme.name === 'night' ? 'rgba(15,12,35,0.97)' : 'rgba(248,248,252,0.97)';

  return (
    <>
      <div
        onClick={() => onOpenChange(!open)}
        style={{
          position: 'fixed', right: open ? 300 : 0, top: '50%', transform: 'translateY(-50%)',
          zIndex: 100, background: theme.glassBg, border: `1px solid ${theme.glassBorder}`,
          borderRadius: '12px 0 0 12px', padding: '12px 8px', cursor: 'pointer',
          backdropFilter: 'blur(20px)', transition: 'right 0.3s ease',
          color: theme.text, fontSize: 18,
        }}
      >⚙</div>
      <div style={{
        position: 'fixed', right: open ? 0 : -300, top: 0, bottom: 0, width: 300,
        background: panelBg, backdropFilter: 'blur(30px) saturate(160%)',
        boxShadow: '-4px 0 24px rgba(0,0,0,0.15)', zIndex: 99,
        overflowY: 'auto', transition: 'right 0.3s ease',
        padding: 20,
      }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: theme.text, marginBottom: 16 }}>Settings</div>

        {row('Units', [
          radio('units', 'F' as TempUnit, '°F'),
          radio('units', 'C' as TempUnit, '°C'),
        ])}
        {row('Time format', [
          radio('fmt', '12h' as TimeFormat, '12h'),
          radio('fmt', '24h' as TimeFormat, '24h'),
        ])}
        {row('Calendar view', [
          radio('calendarMode', 'agenda' as CalendarMode, 'Agenda'),
          radio('calendarMode', 'hourly' as CalendarMode, 'Hourly'),
        ])}
        {row('Theme', (
          <select
            value={tweaks.themeOverride}
            onChange={e => onTweakChange('themeOverride', e.target.value as ThemeOverride)}
            style={{
              background: theme.chip, border: `1px solid ${theme.glassBorder}`,
              borderRadius: 6, padding: '3px 6px', fontSize: 11, color: theme.text,
            }}
          >
            {(['auto', 'morning', 'day', 'evening', 'night'] as ThemeOverride[]).map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        ))}
        {row('Background', (
          <select
            value={tweaks.photoId}
            onChange={e => onTweakChange('photoId', e.target.value)}
            style={{
              background: theme.chip, border: `1px solid ${theme.glassBorder}`,
              borderRadius: 6, padding: '3px 6px', fontSize: 11, color: theme.text,
            }}
          >
            {gallery.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        ))}

        <div style={{ margin: '12px 0 4px', fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', fontWeight: 700, color: theme.sub }}>
          Weather For
        </div>
        <CityPicker place={tweaks.place} onChange={place => onTweakChange('place', place)} theme={theme} />

        <div style={{ margin: '12px 0 4px', fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', fontWeight: 700, color: theme.sub }}>
          Background Effects
        </div>
        {row('Ken Burns zoom', (
          <button
            onClick={() => onTweakChange('fxZoom', !tweaks.fxZoom)}
            style={{
              padding: '4px 10px', borderRadius: 999, border: `1px solid ${theme.glassBorder}`,
              background: tweaks.fxZoom ? theme.accent : theme.chip,
              color: tweaks.fxZoom ? '#fff' : theme.text,
              fontSize: 11, fontWeight: 600, cursor: 'pointer',
            }}
          >
            {tweaks.fxZoom ? 'On' : 'Off'}
          </button>
        ))}
        {row('Pan', (
          <button
            onClick={() => onTweakChange('fxPan', !tweaks.fxPan)}
            style={{
              padding: '4px 10px', borderRadius: 999, border: `1px solid ${theme.glassBorder}`,
              background: tweaks.fxPan ? theme.accent : theme.chip,
              color: tweaks.fxPan ? '#fff' : theme.text,
              fontSize: 11, fontWeight: 600, cursor: 'pointer',
            }}
          >
            {tweaks.fxPan ? 'On' : 'Off'}
          </button>
        ))}
        {row('Tint overlay', (
          <button
            onClick={() => onTweakChange('fxTint', !tweaks.fxTint)}
            style={{
              padding: '4px 10px', borderRadius: 999, border: `1px solid ${theme.glassBorder}`,
              background: tweaks.fxTint ? theme.accent : theme.chip,
              color: tweaks.fxTint ? '#fff' : theme.text,
              fontSize: 11, fontWeight: 600, cursor: 'pointer',
            }}
          >
            {tweaks.fxTint ? 'On' : 'Off'}
          </button>
        ))}
        {row('Intensity', (
          <input
            type="range" min={1} max={10} value={tweaks.intensity}
            onChange={e => onTweakChange('intensity', Number(e.target.value))}
            style={{ width: 80 }}
          />
        ))}

        <div style={{ margin: '12px 0 4px', fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', fontWeight: 700, color: theme.sub }}>
          Task Priority Colors
        </div>
        {row('Overdue', (
          <input
            type="color" value={tweaks.colorOverdue}
            onChange={e => onTweakChange('colorOverdue', e.target.value)}
            style={{ width: 36, height: 28, border: 'none', borderRadius: 6, cursor: 'pointer' }}
          />
        ))}
        {row('Important', (
          <input
            type="color" value={tweaks.colorImportant}
            onChange={e => onTweakChange('colorImportant', e.target.value)}
            style={{ width: 36, height: 28, border: 'none', borderRadius: 6, cursor: 'pointer' }}
          />
        ))}
        {row('Normal', (
          <input
            type="color" value={tweaks.colorNormal}
            onChange={e => onTweakChange('colorNormal', e.target.value)}
            style={{ width: 36, height: 28, border: 'none', borderRadius: 6, cursor: 'pointer' }}
          />
        ))}

        <div style={{ margin: '12px 0 4px', fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', fontWeight: 700, color: theme.sub }}>
          News Topics
        </div>
        <TopicPicker synced={synced} theme={theme} />

        <QuoteSettings synced={synced} theme={theme} open={open} />

        <div style={{ marginTop: 16, fontSize: 11, color: theme.sub, textAlign: 'center' }}>{VERSION_LABEL}</div>
      </div>
    </>
  );
}
