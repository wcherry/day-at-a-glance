import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

const HALF_MILLIS = 320;
const at = (degrees: number) => ({ transform: `perspective(2000px) rotateX(${degrees}deg)` });
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A card that turns over when `side` changes. Only one side is ever there: the old one turns until it is
 * edge on, and the new one from there. Until then `children` stay as they were.
 */
export default function Flip({ side, style, className, children }: { side: string; style?: CSSProperties; className?: string; children: ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(side);
  const kept = useRef(children);
  if (shown === side) kept.current = children;

  useLayoutEffect(() => {
    if (shown === side) return;
    const el = card.current;
    if (!el || still()) { setShown(side); return; }
    const out = el.animate([at(0), at(90)], { duration: HALF_MILLIS, easing: 'ease-in', fill: 'forwards' });
    out.onfinish = () => setShown(side);
    // Done, or turned back halfway. Either way it must not stay edge on.
    return () => { out.onfinish = null; out.cancel(); };
  }, [side, shown]);

  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!still()) card.current?.animate([at(-90), at(0)], { duration: HALF_MILLIS, easing: 'ease-out' });
  }, [shown]);

  return <div ref={card} className={className} style={style}>{kept.current}</div>;
}
