import { useEffect, useRef } from 'react';

/** The remote's keys. LG sends some by number alone, Back among them; Escape stands in for it on a computer. */
export type Key = 'left' | 'right' | 'up' | 'down' | 'ok' | 'back';
type Arrow = Exclude<Key, 'ok' | 'back'>;
const KEYS: Record<string, Key> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'ok', Escape: 'back' };
const BACK = 461;

/** While `active`, every key goes to `on`. */
export function useKeys(active: boolean, on: (key: Key) => void): void {
  const handler = useRef(on);
  handler.current = on;
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const key = e.keyCode === BACK ? 'back' : KEYS[e.key];
      if (!key) return;
      // A held OK would open what it had just opened, and a held Back leave the app.
      if (e.repeat && (key === 'ok' || key === 'back')) { e.preventDefault(); return; }
      const typing = document.activeElement instanceof HTMLInputElement;
      if (typing && (key === 'left' || key === 'right')) return;
      if (key !== 'ok' || !(typing || document.activeElement instanceof HTMLButtonElement)) e.preventDefault();
      handler.current(key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
}

export interface Box { left: number; top: number; right: number; bottom: number }

/** The box an arrow leads to: the nearest that way, with one straight ahead preferred to one off to the side. */
export function nearest(from: Box, to: Box[], arrow: Arrow): number {
  let best = -1, least = Infinity;
  to.forEach((box, i) => {
    const across = arrow === 'left' || arrow === 'right';
    // How far ahead it starts. A pixel of overlap is rounding.
    const ahead = { left: from.left - box.right, right: box.left - from.right, up: from.top - box.bottom, down: box.top - from.bottom }[arrow];
    if (ahead < -1) return;
    const [a0, a1, b0, b1] = across ? [from.top, from.bottom, box.top, box.bottom] : [from.left, from.right, box.left, box.right];
    const aside = Math.max(0, b0 - a1, a0 - b1), off = Math.abs((a0 + a1) / 2 - (b0 + b1) / 2);
    const cost = Math.max(0, ahead) + aside * 3 + off * 0.1;
    if (cost < least) { least = cost; best = i; }
  });
  return best;
}

const overlaps = (a: Box, b: Box) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;

/** Moves the focus. Lists marked `data-scroll` scroll to follow it. */
export function move(arrow: Arrow): void {
  const all = [...document.querySelectorAll<HTMLElement>('button, input')].filter((e) => !e.closest('[inert]') && !(e as HTMLButtonElement).disabled);
  const now = document.activeElement as HTMLElement, list = now?.closest('[data-scroll]');
  if (!all.includes(now)) { all.find((e) => e.hasAttribute('data-first'))?.focus() ?? all[0]?.focus(); return; }
  const reachable = all.filter((e) => {
    if (e === now) return false;
    const its = e.closest('[data-scroll]');
    // Scrolled out of another list, it is not where it says it is.
    return !its || its === list || overlaps(e.getBoundingClientRect(), its.getBoundingClientRect());
  });
  // Within a list first, so its hidden rows come before whatever lies past its edge.
  for (const group of [reachable.filter((e) => list && e.closest('[data-scroll]') === list), reachable]) {
    const to = group[nearest(now.getBoundingClientRect(), group.map((e) => e.getBoundingClientRect()), arrow)];
    if (!to) continue;
    to.focus({ preventScroll: true });
    to.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    return;
  }
}

/** For a screen of buttons: arrows move between them, and Back does what the screen says. */
export function useRemote(onBack: () => void, active = true): void {
  useKeys(active, (key) => {
    if (key === 'back') onBack();
    else if (key !== 'ok') move(key);
    else if (!document.activeElement || document.activeElement === document.body) move('down');
  });
}
