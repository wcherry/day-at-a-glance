import type { Theme } from '../../client/src/types';

/** What the cards, panels and buttons are made of. Denser than the web's glass, and without its blur: read from across a room, drawn by a TV. */
interface Surface { card: string; panel: string; chip: string; sub: string; accent: string; rain: string; overlay: string }

const wash = (top: string, bottom: string) => `linear-gradient(180deg, ${top} 0%, ${bottom} 100%)`;

/** Each unmistakably its own, over any background. */
const SURFACES: Record<string, Surface> = {
  morning: { card: 'rgba(255,226,184,0.84)', panel: '#fff1dc', chip: 'rgba(255,250,240,0.70)', sub: '#5f4632', accent: '#b04a0c', rain: '#1f5f9e', overlay: wash('rgba(255,190,110,0.40)', 'rgba(255,150,90,0.30)') },
  day: { card: 'rgba(222,238,255,0.86)', panel: '#eef6ff', chip: 'rgba(255,255,255,0.75)', sub: '#3f5468', accent: '#1565c0', rain: '#1565c0', overlay: wash('rgba(120,190,255,0.38)', 'rgba(200,230,255,0.28)') },
  evening: { card: 'rgba(246,196,206,0.84)', panel: '#fde9ec', chip: 'rgba(255,240,242,0.65)', sub: '#613a47', accent: '#b0284f', rain: '#2b5a94', overlay: wash('rgba(235,100,110,0.36)', 'rgba(130,40,110,0.36)') },
  night: { card: 'rgba(20,18,40,0.80)', panel: '#1b1a30', chip: 'rgba(255,255,255,0.10)', sub: 'rgba(240,234,252,0.72)', accent: '#a78bfa', rain: '#6bb6ff', overlay: wash('rgba(20,14,50,0.50)', 'rgba(6,6,24,0.62)') },
};

export const surfaceOf = (theme: Theme): Surface => SURFACES[theme.name] ?? SURFACES.day;
