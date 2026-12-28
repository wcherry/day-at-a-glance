import { expect, it } from 'vitest';
import { quoted, roomFor, toggleSource, turned, type Side } from '../../../client/src/quotes';
import type { Quote } from '../../../client/src/types';

const quote = (text: string): Quote => ({ text, author: '', work: '', source: 'mine' });

it('shows the weather between quotes, which come in turn', () => {
  const batch = [quote('a'), quote('b')], seen: Array<string | null> = [];
  let side: Side = { quote: null, next: 0 };
  for (let i = 0; i < 6; i++) { side = turned(side, batch); seen.push(side.quote?.text ?? null); }
  expect(seen).toEqual(['a', null, 'b', null, 'a', null]);
});

it('stays on the weather without quotes, and leaves one that is gone', () => {
  expect(turned({ quote: null, next: 3 }, [])).toEqual({ quote: null, next: 3 });
  expect(turned({ quote: quote('a'), next: 3 }, [])).toEqual({ quote: null, next: 3 });
});

it('turns a source on and off', () => {
  const some = { on: true, every: 60, sources: ['famous' as const] };
  expect(toggleSource(some, 'mine').sources).toEqual(['famous', 'mine']);
  expect(toggleSource(some, 'famous').sources).toEqual([]);
});

it('adds quotation marks only where there are none', () => {
  expect([quoted('Hi'), quoted('“Hi,” he said'), quoted('"Hi"')]).toEqual(['“Hi”', '“Hi,” he said', '"Hi"']);
});

it('keeps to what the server takes', () => {
  expect(roomFor(Array(50).fill({ text: 'x', author: '' }))).toBe(true);
  expect(roomFor(Array(51).fill({ text: 'x', author: '' }))).toBe(false);
  expect(roomFor(Array(50).fill({ text: 'é'.repeat(150), author: '' }))).toBe(false);
});
