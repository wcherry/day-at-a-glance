import { expect, test } from 'vitest';
import { endPosition, matches, moveTask, NO_FILTER, type TaskFilter } from '../../../client/src/tasks';
import type { Task } from '../../../client/src/types';

const task = (id: string, dueDate: string | null = null, done = false, position = 0): Task => ({ id, title: id, due: '', priority: 'normal', done, dueDate, position });
const ids = (tasks: Task[]) => tasks.map((t) => t.id).join('');

const now = new Date(2026, 11, 29, 23, 30);
const all = [task('a', '2026-12-28'), task('b', '2026-12-28', true), task('c', '2026-12-29'), task('d', '2027-01-05'), task('e', '2027-01-06'), task('f')];

test.each<[Partial<TaskFilter>, string]>([
  [{}, 'abcdef'],
  [{ status: 'open' }, 'acdef'],
  [{ status: 'done' }, 'b'],
  [{ due: 'overdue' }, 'a'],
  [{ due: 'today' }, 'c'],
  [{ due: 'week' }, 'cd'],
  [{ due: 'none' }, 'f'],
  [{ due: 'today', status: 'done' }, ''],
])('the filter %j shows "%s"', (filter, shown) => {
  expect(ids(all.filter((t) => matches(t, { ...NO_FILTER, ...filter }, now)))).toBe(shown);
});

test('a task is moved up, down and to either end', () => {
  const list = ['a', 'b', 'c', 'd'].map((id) => task(id));
  expect(ids(moveTask(list, 'c', { id: 'a', after: false }))).toBe('cabd');
  expect(ids(moveTask(list, 'a', { id: 'c', after: false }))).toBe('bacd');
  expect(ids(moveTask(list, 'a', { id: 'd', after: true }))).toBe('bcda');
  expect(moveTask(list, 'c', { id: 'a', after: false }).map((t) => t.position)).toEqual([0, 1, 2, 3]);
});

test('a move that changes nothing gives the same list', () => {
  const list = ['a', 'b', 'c'].map((id) => task(id));
  expect(moveTask(list, 'b', { id: 'a', after: true })).toBe(list);
  expect(moveTask(list, 'b', { id: 'b', after: true })).toBe(list);
  expect(moveTask(list, 'b', { id: 'gone', after: true })).toBe(list);
});

test('a new task goes after the last, even when some before it were deleted', () => {
  expect(endPosition([])).toBe(0);
  expect(endPosition([task('a', null, false, 1), task('b', null, false, 6)])).toBe(7);
});
