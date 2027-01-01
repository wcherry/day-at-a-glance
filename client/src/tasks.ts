import type { Task } from './types';

export const DUE_FILTERS = [['any', 'Any date'], ['overdue', 'Overdue'], ['today', 'Today'], ['week', 'Next 7 days'], ['none', 'No date']] as const;
export const STATUS_FILTERS = [['all', 'All'], ['open', 'To do'], ['done', 'Done']] as const;

export interface TaskFilter { due: typeof DUE_FILTERS[number][0]; status: typeof STATUS_FILTERS[number][0] }
export const NO_FILTER: TaskFilter = { due: 'any', status: 'all' };

const ymd = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function matches(task: Task, { due, status }: TaskFilter, now: Date): boolean {
  if (status !== 'all' && task.done !== (status === 'done')) return false;
  if (due === 'any') return true;
  const day = task.dueDate ?? null;
  if (day === null || due === 'none') return day === null && due === 'none';
  const today = ymd(now);
  // What is done is no longer overdue.
  if (due === 'overdue') return day < today && !task.done;
  if (due === 'today') return day === today;
  return day >= today && day <= ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7));
}

/** Where a dragged task is dropped: next to another, so that tasks hidden by a filter stay where they are. */
export interface Drop { id: string; after: boolean }

/** The same list if nothing moves. */
export function moveTask(tasks: Task[], id: string, to: Drop): Task[] {
  const moved = tasks.find(t => t.id === id);
  const rest = tasks.filter(t => t.id !== id);
  const at = rest.findIndex(t => t.id === to.id);
  if (!moved || at < 0) return tasks;
  const next = [...rest];
  next.splice(at + Number(to.after), 0, moved);
  if (next.every((t, i) => t === tasks[i])) return tasks;
  // As the server numbers them.
  return next.map((task, position) => ({ ...task, position }));
}

/** The position that puts a new task at the end. */
export const endPosition = (tasks: Task[]): number => Math.max(-1, ...tasks.map(t => t.position ?? 0)) + 1;
