import type { GalleryItem, Theme } from '../types';

interface BackgroundProps {
  photoId: string;
  gallery: GalleryItem[];
  effects: string[];
  intensity: number;
  theme: Theme;
}

export default function Background({ photoId, gallery, effects, intensity, theme }: BackgroundProps) {
  const item = gallery.find(g => g.id === photoId) ?? gallery[0];
  const dur = 20 - intensity * 1.5;

  const animation = effects.includes('zoom')
    ? `kbZoom ${dur}s ease-in-out infinite alternate`
    : effects.includes('pan')
    ? `kbPan ${25 - intensity}s ease-in-out infinite alternate`
    : 'none';

  return (
    <>
      <style>{`
        @keyframes kbZoom {
          from { transform: scale(1); }
          to { transform: scale(1.12); }
        }
        @keyframes kbPan {
          0% { background-position: 20% 40%; }
          100% { background-position: 80% 60%; }
        }
      `}</style>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 0,
          backgroundImage: item?.css ?? '',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          animation,
        }}
      />
      {effects.includes('tint') && item && (
        <div style={{
          position: 'absolute',
          inset: 0,
          zIndex: 0,
          background: `${item.tint}22`,
          pointerEvents: 'none',
        }} />
      )}
      <div style={{
        position: 'absolute',
        inset: 0,
        zIndex: 0,
        background: theme.overlay,
        pointerEvents: 'none',
      }} />
    </>
  );
}
