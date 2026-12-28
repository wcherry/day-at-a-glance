import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { connectReadwise, disconnectReadwise, fetchReadwise, type ReadwiseConnection } from '../api';
import type { Synced } from '../hooks/useSettings';
import { FLIP_TIMES, MAX_AUTHOR_LENGTH, MAX_QUOTE_LENGTH, roomFor, SOURCE_NAMES, toggleSource, ZENQUOTES_URL } from '../quotes';
import type { MyQuote, QuoteSource, Theme } from '../types';

const ERROR = '#e34a52';

export default function QuoteSettings({ synced, theme, open }: { synced: Synced; theme: Theme; open: boolean }) {
  const { settings, ready, error, change, reload } = synced;
  const quotes = settings?.quotes, mine = settings?.myQuotes ?? [];
  const [readwise, setReadwise] = useState<ReadwiseConnection | null>(null);
  const [editing, setEditing] = useState<'readwise' | 'mine' | null>(null);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [draft, setDraft] = useState<MyQuote>({ text: '', author: '' });

  // Again while the count is on its way.
  const counting = !!readwise?.connected && !readwise.refused && readwise.count === null;
  useEffect(() => {
    if (!open || !quotes) return;
    let live = true;
    const load = () => fetchReadwise().then(r => { if (live) setReadwise(r); }, e => console.error('Failed to load the Readwise connection', e));
    void load();
    const timer = setInterval(load, counting ? 5_000 : 60_000);
    return () => { live = false; clearInterval(timer); };
  }, [open, !quotes, counting]);

  const heading = (text: string) => (
    <div style={{ margin: '14px 0 4px', fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', fontWeight: 700, color: theme.sub }}>{text}</div>
  );
  const pill = (label: string, onClick?: () => void, on = false) => (
    <button key={label} type={onClick ? 'button' : 'submit'} disabled={busy} onClick={onClick} style={{
      padding: '4px 10px', borderRadius: 999, border: `1px solid ${theme.glassBorder}`, background: on ? theme.accent : theme.chip,
      color: on ? '#fff' : theme.text, fontSize: 11, fontWeight: 600, cursor: 'pointer', opacity: busy ? 0.6 : 1,
    }}>{label}</button>
  );
  const toggle = (label: string, on: boolean, onClick: () => void) => (
    <button role="switch" aria-checked={on} aria-label={label} onClick={onClick} style={{
      width: 36, height: 22, flex: 'none', border: 'none', borderRadius: 11, padding: 3, cursor: 'pointer',
      background: on ? theme.accent : '#7d8896', display: 'flex', justifyContent: on ? 'flex-end' : 'flex-start',
    }}><span style={{ width: 16, height: 16, borderRadius: '50%', background: '#fff' }} /></button>
  );
  const row = (name: string, about: ReactNode, control: ReactNode, more?: ReactNode) => (
    <div style={{ padding: '8px 0', borderBottom: `1px solid ${theme.glassBorder}` }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 500, color: theme.text }}>{name}</div>
          {about && <div style={{ fontSize: 11, color: theme.sub, marginTop: 2 }}>{about}</div>}
        </div>
        <div style={{ display: 'flex', gap: 4, alignItems: 'center', flex: 'none' }}>{control}</div>
      </div>
      {more}
    </div>
  );
  const box: React.CSSProperties = { marginTop: 8, padding: 10, borderRadius: 10, background: theme.chip, border: `1px solid ${theme.glassBorder}`, display: 'flex', flexDirection: 'column', gap: 8 };
  const field: React.CSSProperties = {
    width: '100%', padding: '7px 9px', borderRadius: 8, border: '1px solid #7d8896', font: 'inherit', fontSize: 12, resize: 'vertical',
    background: theme.name === 'night' ? '#1b1a30' : '#fff', color: theme.text,
  };
  const small: React.CSSProperties = { fontSize: 11, lineHeight: 1.45, color: theme.sub };
  const alert = problem && <div role="alert" style={{ ...small, color: ERROR }}>{problem}</div>;

  if (!quotes) {
    return <>{heading('Quotes')}<div style={{ ...small, padding: '8px 0' }}>{ready ? 'Couldn’t load your quote settings.' : 'Loading…'}</div></>;
  }

  const source = (id: QuoteSource) => toggle(SOURCE_NAMES[id], quotes.sources.includes(id), () => change({ quotes: toggleSource(quotes, id) }));
  const edit = (what: typeof editing) => { setEditing(what); setProblem(''); setToken(''); };
  const attempt = async (action: () => Promise<ReadwiseConnection>) => {
    setBusy(true);
    setProblem('');
    try { setReadwise(await action()); edit(null); reload(); } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  };
  const connect = (e: FormEvent) => {
    e.preventDefault();
    if (token.trim()) void attempt(() => connectReadwise(token.trim()));
  };
  const add = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.text.trim();
    if (!text) return;
    const all = [...mine, { text, author: draft.author.trim() }];
    if (!roomFor(all)) { setProblem('There is no room for another. Remove one first.'); return; }
    setProblem('');
    setDraft({ text: '', author: '' });
    // The first one turns them on.
    change({ myQuotes: all, ...(mine.length || quotes.sources.includes('mine') ? {} : { quotes: toggleSource(quotes, 'mine') }) });
  };

  const about = !readwise ? 'Your highlights'
    : readwise.refused ? <span style={{ color: ERROR }}>Your token no longer works</span>
    : readwise.connected ? `Connected${readwise.count === null ? '' : ` · ${readwise.count.toLocaleString()} short enough to show`}`
    : readwise.available ? 'Your highlights from books and articles' : 'Needs CREDENTIALS_KEY set on the server';

  return (
    <>
      {heading('Quotes')}
      {error && <div role="alert" style={{ ...small, color: ERROR }}>{error}</div>}
      {row('Show quotes', 'In turn with the forecast', toggle('Show quotes', quotes.on, () => change({ quotes: { ...quotes, on: !quotes.on } })))}
      {quotes.on && <>
        {row('Flip every', null, FLIP_TIMES.map(([every, label]) => pill(label, () => change({ quotes: { ...quotes, every } }), quotes.every === every)))}

        {heading('Public quotes')}
        {row(SOURCE_NAMES.famous, 'Built in', source('famous'))}
        {row(SOURCE_NAMES.zenquotes, <>From <a href={ZENQUOTES_URL} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>zenquotes.io</a>, no key needed</>, source('zenquotes'))}

        {heading('Your quotes')}
        {row(SOURCE_NAMES.readwise, about,
          readwise?.connected ? (!readwise.refused && source('readwise')) : readwise?.available && editing !== 'readwise' && pill('Connect', () => edit('readwise')),
          editing === 'readwise' ? (
            <form onSubmit={connect} style={box}>
              <label htmlFor="readwise-token" style={{ fontSize: 11, fontWeight: 600, color: theme.text }}>Access token</label>
              <input id="readwise-token" type="password" autoComplete="off" autoFocus value={token} onChange={e => setToken(e.target.value)} placeholder="Paste it here" style={field} />
              {alert}
              <div style={small}>
                Copy it from <a href="https://readwise.io/access_token" target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>readwise.io/access_token</a>. It is kept encrypted and never shown again.
              </div>
              <div style={{ display: 'flex', gap: 6 }}>{pill(busy ? 'Checking…' : 'Check and save', undefined, true)}{pill('Cancel', () => edit(null))}</div>
            </form>
          ) : readwise?.connected && (
            <>
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                {readwise.available && pill('Replace token', () => edit('readwise'))}
                {pill('Disconnect', () => void attempt(disconnectReadwise))}
              </div>
              {!editing && alert}
            </>
          ))}
        {row(SOURCE_NAMES.mine, mine.length ? `${mine.length} saved` : 'Type or paste your own',
          <>{pill(editing === 'mine' ? 'Done' : mine.length ? 'Edit' : 'Add', () => edit(editing === 'mine' ? null : 'mine'))}{mine.length > 0 && source('mine')}</>,
          editing === 'mine' && (
            <form onSubmit={add} style={box}>
              {mine.map((q, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', ...small }}>
                  <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}><span style={{ color: theme.text }}>{q.text}</span>{q.author && ` · ${q.author}`}</span>
                  <button type="button" aria-label={`Remove “${q.text.slice(0, 40)}”`} onClick={() => { setProblem(''); change({ myQuotes: mine.filter((_, j) => j !== i) }); }}
                    style={{ border: 'none', background: 'none', color: theme.sub, cursor: 'pointer', fontSize: 16, lineHeight: 1, padding: 2 }}>×</button>
                </div>
              ))}
              <textarea aria-label="Quote" rows={3} maxLength={MAX_QUOTE_LENGTH} value={draft.text} onChange={e => setDraft({ ...draft, text: e.target.value })} placeholder="Quote" style={field} />
              <input aria-label="Who said it" maxLength={MAX_AUTHOR_LENGTH} value={draft.author} onChange={e => setDraft({ ...draft, author: e.target.value })} placeholder="Who said it (optional)" style={field} />
              {alert}
              <div>{pill('Add quote', undefined, true)}</div>
            </form>
          ))}
      </>}
    </>
  );
}
