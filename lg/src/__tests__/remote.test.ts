import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Box } from '../remote';

let nearest: typeof import('../remote').nearest;
beforeAll(async () => { vi.stubGlobal('window', {}); ({ nearest } = await import('../remote')); });

const box = (left: number, top: number, width: number, height: number): Box => ({ left, top, right: left + width, bottom: top + height });

describe('where an arrow leads', () => {
  const settings = box(400, 250, 100, 40), today = box(0, 320, 400, 500), monday = box(410, 320, 200, 500);
  const task1 = box(900, 380, 400, 60), task2 = box(900, 440, 400, 60), story = box(0, 840, 600, 170), story3 = box(900, 840, 400, 170);
  const all = [settings, today, monday, task1, task2, story, story3];
  const go = (from: Box, arrow: 'left' | 'right' | 'up' | 'down') => all[nearest(from, all.filter((b) => b), arrow)];

  it('goes to what is beside it', () => {
    expect(go(today, 'right')).toBe(monday);
    expect(go(monday, 'left')).toBe(today);
  });
  it('goes down a list, then past it', () => {
    expect(go(task1, 'down')).toBe(task2);
    expect(go(task2, 'down')).toBe(story3);
  });
  it('comes back from below', () => {
    expect(go(story, 'up')).toBe(today);
    expect(go(story3, 'up')).toBe(task2);
  });
  it('stays put at an edge', () => {
    expect(nearest(today, all, 'left')).toBe(-1);
    expect(nearest(settings, all, 'up')).toBe(-1);
  });
});
