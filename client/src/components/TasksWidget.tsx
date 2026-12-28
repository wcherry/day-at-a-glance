import { useState } from 'react';
import { useTasks } from '../hooks/useData';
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

function TaskRow({ task, theme, taskColors, onToggle, onDelete }: {
  task: Task; theme: Theme; taskColors: TaskColors;
  onToggle: () => void; onDelete: () => void;
}) {
  const borderColor = taskColors[task.priority];
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px',
      borderRadius: 10, marginBottom: 4,
      borderLeft: `3px solid ${borderColor}`,
      background: task.done
        ? 'transparent'
        : (theme.name === 'night' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)'),
      opacity: task.done ? 0.5 : 1,
    }}>
      <div onClick={onToggle} style={{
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
  const { loaded, toggle, add, remove } = useTasks();
  const tasks = loaded.data ?? [];
  const [newTitle, setNewTitle] = useState('');

  const glassBg = flat
    ? (theme.name === 'night' ? 'rgba(20,18,40,0.22)' : 'rgba(255,255,255,0.18)')
    : theme.glassBg;

  const handleAdd = async () => {
    const t = newTitle.trim();
    if (!t) return;
    setNewTitle('');
    try {
      await add(t);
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
      </div>
      {!loaded.data ? <Waiting of={loaded} what="your tasks" theme={theme} /> : <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
        {tasks.map(task => (
          <TaskRow
            key={task.id}
            task={task}
            theme={theme}
            taskColors={taskColors}
            onToggle={() => toggle(task.id, !task.done)}
            onDelete={() => remove(task.id)}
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
