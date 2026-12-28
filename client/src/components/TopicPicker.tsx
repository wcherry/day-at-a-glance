import type { Synced } from '../hooks/useSettings';
import { useNewsTopics } from '../hooks/useData';
import { toggleTopic, topicLabel } from '../topics';
import type { Theme } from '../types';

export default function TopicPicker({ synced, theme }: { synced: Synced; theme: Theme }) {
  const { settings, ready, error, change } = synced;
  const available = useNewsTopics();
  const chosen = settings?.newsTopics;

  if (!chosen || !available) {
    return <div style={{ fontSize: 11, color: theme.sub, padding: '8px 0' }}>{ready && !chosen ? 'Couldn’t load your topics.' : 'Loading…'}</div>;
  }
  const full = chosen.length >= available.max;
  return (
    <>
      <div role={error ? 'alert' : undefined} style={{ fontSize: 11, color: error ? '#e34a52' : theme.sub, padding: '4px 0 8px' }}>
        {error || `${chosen.map(topicLabel).join(', ')}. Choose up to ${available.max}, shared with your other devices and TVs.`}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
        {available.topics.map(topic => {
          const on = chosen.includes(topic), locked = on ? chosen.length === 1 : full;
          return (
            <button key={topic} aria-pressed={on} disabled={locked}
              title={locked ? (on ? 'Keep at least one topic' : `Up to ${available.max} topics`) : undefined}
              onClick={() => change({ newsTopics: toggleTopic(chosen, topic, available.max) })}
              style={{
                padding: '4px 10px', borderRadius: 999, border: `1px solid ${theme.glassBorder}`,
                background: on ? theme.accent : theme.chip, color: on ? '#fff' : theme.text,
                fontSize: 11, fontWeight: 600, cursor: locked ? 'default' : 'pointer', opacity: locked && !on ? 0.45 : 1,
              }}>{topicLabel(topic)}</button>
          );
        })}
      </div>
    </>
  );
}
