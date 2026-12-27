import { describe, expect, it, vi } from 'vitest';
import type { CalendarEvent, Task } from '../../../client/src/types';
import { eventSpan, eventTime, inOrder, isOver } from '../model';

vi.stubGlobal('__SERVER__', '');
const { candidates } = await import('../server');
const event = (e: Partial<CalendarEvent>): CalendarEvent => ({ start: 9, end: 10, allDay: false, title: '', loc: '', color: 'blue', ...e });

describe('times', () => {
  it('tells them either way', () => {
    expect([0, 9.25, 12, 14.5, 24].map((h) => eventTime(h, '12h'))).toEqual(['12:00 AM', '9:15 AM', '12:00 PM', '2:30 PM', '12:00 AM']);
    expect([0, 9.25, 23.75].map((h) => eventTime(h, '24h'))).toEqual(['00:00', '09:15', '23:45']);
    expect(eventSpan(event({ allDay: true }), '12h')).toBe('All day');
  });
  it('knows what is over', () => {
    const now = new Date(2026, 0, 1, 10, 0);
    expect(isOver(event({}), now)).toBe(true);
    expect(isOver(event({ end: 10.5 }), now)).toBe(false);
    expect(isOver(event({ allDay: true, end: 0 }), now)).toBe(false);
  });
});

it('puts pressing tasks first and done ones last', () => {
  const task = (id: string, priority: Task['priority'], done = false): Task => ({ id, title: id, due: '', priority, done });
  expect(inOrder([task('a', 'normal'), task('b', 'overdue', true), task('c', 'overdue'), task('d', 'important')]).map((t) => t.id)).toEqual(['c', 'd', 'a', 'b']);
});

it('reads a typed address', () => {
  expect(candidates(' home.example.com/ ')).toEqual(['https://home.example.com', 'http://home.example.com']);
  expect(candidates('192.168.1.5:3000')).toEqual(['https://192.168.1.5:3000', 'http://192.168.1.5:3000']);
  expect(candidates('HTTP://Example.com/glance/')).toEqual(['http://example.com/glance']);
  expect(candidates('  ')).toEqual([]);
  expect(candidates('not an address')).toEqual([]);
});
