import { useState, useMemo, useEffect } from 'react';
import type { TempUnit, TimeFormat, ThemeOverride, CalendarMode, TaskColors, Place } from './types';
import { themeForHour } from './utils';
import { getAuthToken, onSessionExpired } from './api';
import { useGallery } from './hooks/useData';
import Background from './components/Background';
import FixedLayout from './layouts/FixedLayout';
import { useSettings } from './hooks/useSettings';
import { useNow } from './hooks/usePolled';
import TweaksPanel from './components/TweaksPanel';
import UserMenu from './components/UserMenu';
import LoginPage from './components/LoginPage';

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

const DEFAULTS: Tweaks = {
  place: null,
  units: 'F',
  fmt: '12h',
  photoId: 'alpine',
  fxZoom: true,
  fxPan: true,
  fxTint: true,
  intensity: 3,
  themeOverride: 'auto',
  calendarMode: 'agenda',
  colorOverdue: '#e34a52',
  colorImportant: '#f0a830',
  colorNormal: '#7d8590',
};

function loadTweaks(): Tweaks {
  try {
    const saved = localStorage.getItem('daag-tweaks');
    if (saved) return { ...DEFAULTS, ...JSON.parse(saved) };
  } catch { /* ignore */ }
  return { ...DEFAULTS };
}

export default function App() {
  const [authed, setAuthed] = useState(() => !!getAuthToken());
  const [tweaks, setTweaks] = useState<Tweaks>(loadTweaks);
  const [refreshKey, setRefreshKey] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const hour = useNow().getHours();
  const gallery = useGallery();
  const synced = useSettings(authed);

  useEffect(() => onSessionExpired(() => setAuthed(false)), []);

  const theme = useMemo(
    () => themeForHour(hour, tweaks.themeOverride),
    [hour, tweaks.themeOverride]
  );

  const effects = useMemo(() => {
    const e: string[] = [];
    if (tweaks.fxZoom) e.push('zoom');
    if (tweaks.fxPan) e.push('pan');
    if (tweaks.fxTint) e.push('tint');
    return e;
  }, [tweaks.fxZoom, tweaks.fxPan, tweaks.fxTint]);

  if (!authed) {
    return <LoginPage onLogin={() => setAuthed(true)} />;
  }

  const setTweak = <K extends keyof Tweaks>(key: K, value: Tweaks[K]) => {
    setTweaks(prev => {
      const next = { ...prev, [key]: value };
      localStorage.setItem('daag-tweaks', JSON.stringify(next));
      return next;
    });
  };

  const taskColors: TaskColors = {
    overdue: tweaks.colorOverdue,
    important: tweaks.colorImportant,
    normal: tweaks.colorNormal,
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#1a1a2a' }}>
      <Background photoId={tweaks.photoId} gallery={gallery} effects={effects} intensity={tweaks.intensity} theme={theme} />
      <div style={{ position: 'relative', zIndex: 1, width: '100%', height: '100%' }}>
        <FixedLayout
          key={refreshKey}
          theme={theme}
          units={tweaks.units}
          fmt={tweaks.fmt}
          calendarMode={tweaks.calendarMode}
          taskColors={taskColors}
          newsTopics={synced.settings?.newsTopics}
          newsReady={synced.ready}
          settings={synced.settings}
          place={tweaks.place}
          onChooseCity={() => setSettingsOpen(true)}
        />
      </div>
      <TweaksPanel tweaks={tweaks} onTweakChange={setTweak} gallery={gallery} theme={theme} synced={synced} open={settingsOpen} onOpenChange={setSettingsOpen} />
      <UserMenu theme={theme} onLogout={() => { setSettingsOpen(false); setAuthed(false); }} onSettings={() => setSettingsOpen(true)} onRefresh={() => setRefreshKey(k => k + 1)} />
    </div>
  );
}
