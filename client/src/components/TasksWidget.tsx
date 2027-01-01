import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useTasks } from '../hooks/useData';
import { useNow } from '../hooks/usePolled';
import { DUE_FILTERS, matches, NO_FILTER, STATUS_FILTERS, type Drop, type TaskFilter } from '../tasks';
import { Stale, Waiting } from './LoadState';
import type { Theme, Task, TaskColors } from '../types';

interface TasksWidgetProps {
  theme: Theme;
  taskColors: TaskColors;
  flat?: boolean;
}

function PrioDot({ color }: { color: string }) {
  return (
    <span style={{
      display: 'inline-block', width: 8, height: 8,
      borderRadius: '50%', background: color, flexShrink: 0,
    }} />
  );
}

const FILTER_KEY = 'daag-task-filter';

function savedFilter(): TaskFilter {
  try {
    const saved = JSON.parse(localStorage.getItem(FILTER_KEY) ?? '{}');
    return {
      due: DUE_FILTERS.find(([k]) => k === saved.due)?.[0] ?? NO_FILTER.due,
      status: STATUS_FILTERS.find(([k]) => k === saved.status)?.[0] ?? NO_FILTER.status,
    };
  } catch { return NO_FILTER; }
}

function FilterSelect<K extends string>({ label, value, options, onChange, theme }: {
  label: string; value: K; options: readonly (readonly [K, string])[]; onChange: (value: K) => void; theme: Theme;
}) {
  return (
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value as K)} style={{
      flex: 1, minWidth: 0, background: theme.chip, border: `1px solid ${theme.glassBorder}`,
      borderRadius: 8, padding: '4px 6px', fontSize: 11, color: theme.text, cursor: 'pointer',
    }}>
      {options.map(([k, name]) => <option key={k} value={k} style={{ color: '#1a1a2e', background: '#fff' }}>{name}</option>)}
    </select>
  );
}

const EDGE = 28;

/** Dragging rows, marked with data-task, within a list that scrolls. Nothing moves until the drop. */
function useDragRows(onDrop: (id: string, to: Drop) => void) {
  const list = useRef<HTMLDivElement>(null);
  const y = useRef(0);
  const [dragging, setDragging] = useState<string | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);

  const dropAt = (): Drop | null => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>('[data-task]') ?? [])];
    for (const row of rows) {
      const { top, height } = row.getBoundingClientRect();
      if (y.current < top + height / 2) return { id: row.dataset.task!, after: false };
    }
    const last = rows[rows.length - 1];
    return last ? { id: last.dataset.task!, after: true } : null;
  };

  const stop = () => { setDragging(null); setDrop(null); };

  useEffect(() => {
    if (!dragging) return;
    let frame: number;
    const follow = () => {
      const el = list.current;
      if (el) {
        const { top, bottom } = el.getBoundingClientRect();
        if (y.current < top + EDGE) el.scrollTop -= 5;
        else if (y.current > bottom - EDGE) el.scrollTop += 5;
      }
      const to = dropAt();
      setDrop(was => was?.id === to?.id && was?.after === to?.after ? was : to);
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') stop(); };
    window.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('keydown', onKey); };
  }, [dragging]);

  const rowProps = (id: string) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      const target = e.target as Element;
      // A finger anywhere but on the grip scrolls the list.
      const grip = target.closest('[data-grip]');
      if (e.button !== 0 || (!grip && (e.pointerType !== 'mouse' || target.closest('button, [role=checkbox]')))) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      y.current = e.clientY;
      setDragging(id);
    },
    onPointerMove: (e: PointerEvent) => { y.current = e.clientY; },
    onPointerUp: (e: PointerEvent) => {
      if (dragging !== id) return;
      y.current = e.clientY;
      const to = dropAt();
      stop();
      if (to) onDrop(id, to);
    },
    onPointerCancel: stop,
  });

  return { list, dragging, drop, rowProps };
}

function TaskRow({ task, theme, taskColors, onToggle, onDelete, onStep, dragging, mark, rowProps }: {
  task: Task; theme: Theme; taskColors: TaskColors;
  onToggle: () => void; onDelete: () => void;
  /** Up (-1) or down (1) one place, by keyboard. */
  onStep: (by: -1 | 1) => void;
  dragging: boolean; mark: 'above' | 'below' | null;
  rowProps: ReturnType<ReturnType<typeof useDragRows>['rowProps']>;
}) {
  const borderColor = taskColors[task.priority];
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    onStep(e.key === 'ArrowUp' ? -1 : 1);
  };
  return (
    <div data-task={task.id} {...rowProps} style={{
      position: 'relative', userSelect: 'none', WebkitUserSelect: 'none', cursor: dragging ? 'grabbing' : 'grab',
      display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px 8px 4px',
      borderRadius: 10, marginBottom: 4,
      borderLeft: `3px solid ${borderColor}`,
      background: task.done
        ? 'transparent'
        : (theme.name === 'night' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)'),
      opacity: dragging ? 0.35 : task.done ? 0.5 : 1,
    }}>
      {mark && <div style={{
        position: 'absolute', left: 0, right: 0, [mark === 'above' ? 'top' : 'bottom']: -3,
        height: 2, borderRadius: 1, background: theme.accent, pointerEvents: 'none',
      }} />}
      <button data-grip onKeyDown={onKeyDown} aria-label={`Move ${task.title}`} title="Drag to move, or use the arrow keys" style={{
        background: 'none', border: 'none', color: theme.sub, fontSize: 12, lineHeight: 1, padding: '6px 4px',
        marginRight: -6, opacity: 0.85, cursor: 'inherit', flexShrink: 0, touchAction: 'none',
      }}>⠿</button>
      <div role="checkbox" aria-checked={task.done} aria-label={task.title} onClick={onToggle} style={{
        width: 18, height: 18, borderRadius: '50%', border: `2px solid ${borderColor}`,
        cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: task.done ? borderColor : 'transparent',
      }}>
        {task.done && <span style={{ color: '#fff', fontSize: 10, fontWeight: 700 }}>✓</span>}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 13, fontWeight: 500, color: theme.text,
          textDecoration: task.done ? 'line-through' : 'none',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {task.title}
        </div>
        <div style={{ fontSize: 10, color: theme.sub }}>{task.due}</div>
      </div>
      <button onClick={onDelete} style={{
        background: 'none', border: 'none', cursor: 'pointer', color: theme.sub,
        fontSize: 14, padding: '0 2px', opacity: 0.4, flexShrink: 0,
      }}>×</button>
    </div>
  );
}

export default function TasksWidget({ theme, taskColors, flat = false }: TasksWidgetProps) {
  const { loaded, toggle, add, remove, move } = useTasks();
  const tasks = loaded.data ?? [];
  const [newTitle, setNewTitle] = useState('');
  const now = useNow();
  const [filter, setFilter] = useState(savedFilter);
  const shown = tasks.filter(t => matches(t, filter, now));
  const { list, dragging, drop, rowProps } = useDragRows(move);

  const changeFilter = (part: Partial<TaskFilter>) => {
    const next = { ...filter, ...part };
    setFilter(next);
    try { localStorage.setItem(FILTER_KEY, JSON.stringify(next)); } catch { /* It still works until the page is closed. */ }
  };

  const step = (index: number, by: -1 | 1) => {
    const neighbour = shown[index + by];
    if (neighbour) move(shown[index].id, { id: neighbour.id, after: by > 0 });
  };

  const glassBg = flat
    ? (theme.name === 'night' ? 'rgba(20,18,40,0.22)' : 'rgba(255,255,255,0.18)')
    : theme.glassBg;

  const handleAdd = async () => {
    const t = newTitle.trim();
    if (!t) return;
    setNewTitle('');
    try {
      const task = await add(t);
      // Show what was just added, rather than have it seem lost.
      if (task && !matches(task, filter, new Date())) changeFilter(NO_FILTER);
    } catch (err) {
      console.error('Failed to add task', err);
      // Give the text back unless the user has already started typing something else.
      setNewTitle(current => current || t);
    }
  };

  const overdueCount = tasks.filter(t => t.priority === 'overdue' && !t.done).length;
  const importantCount = tasks.filter(t => t.priority === 'important' && !t.done).length;
  const normalCount = tasks.filter(t => t.priority === 'normal' && !t.done).length;

  return (
    <div id="widget-tasks" style={{
      background: glassBg,
      backdropFilter: flat ? 'blur(18px) saturate(140%)' : 'blur(24px) saturate(160%)',
      WebkitBackdropFilter: flat ? 'blur(18px) saturate(140%)' : 'blur(24px) saturate(160%)',
      border: flat ? 'none' : `1px solid ${theme.glassBorder}`,
      borderRadius: 24, padding: 20,
      boxShadow: flat ? 'none' : '0 8px 28px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.4)',
      color: theme.text, height: '100%', display: 'flex', flexDirection: 'column',
      overflow: 'hidden',
    }}>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', fontWeight: 700, color: theme.sub }}>Tasks</div>
        {loaded.data && <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
            <PrioDot color={taskColors.overdue} />{overdueCount}
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
            <PrioDot color={taskColors.important} />{importantCount}
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
            <PrioDot color={taskColors.normal} />{normalCount}
          </span>
          <Stale of={loaded} what="your tasks" theme={theme} />
        </div>}
        {loaded.data && <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          <FilterSelect label="Filter by due date" value={filter.due} options={DUE_FILTERS} onChange={due => changeFilter({ due })} theme={theme} />
          <FilterSelect label="Filter by status" value={filter.status} options={STATUS_FILTERS} onChange={status => changeFilter({ status })} theme={theme} />
        </div>}
      </div>
      {!loaded.data ? <Waiting of={loaded} what="your tasks" theme={theme} /> : <div ref={list} style={{ flex: 1, overflowY: 'auto', minHeight: 0, paddingTop: 3 }}>
        {tasks.length > 0 && !shown.length && <div style={{ fontSize: 12, color: theme.sub }}>No tasks match.</div>}
        {shown.map((task, i) => (
          <TaskRow
            key={task.id}
            task={task}
            theme={theme}
            taskColors={taskColors}
            onToggle={() => toggle(task.id, !task.done)}
            onDelete={() => remove(task.id)}
            onStep={by => step(i, by)}
            dragging={dragging === task.id}
            mark={dragging && drop?.id === task.id ? (drop.after ? 'below' : 'above') : null}
            rowProps={rowProps(task.id)}
          />
        ))}
      </div>}
      <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
        <input
          value={newTitle}
          onChange={e => setNewTitle(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
          placeholder="Add task..."
          style={{
            flex: 1, background: theme.chip, border: `1px solid ${theme.glassBorder}`,
            borderRadius: 8, padding: '7px 10px', fontSize: 12, color: theme.text,
            outline: 'none',
          }}
        />
        <button onClick={handleAdd} style={{
          background: theme.accent, color: '#fff', border: 'none',
          borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer',
        }}>+</button>
      </div>
    </div>
  );
}
