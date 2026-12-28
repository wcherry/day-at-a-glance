import { useFitText } from '../hooks/useFitText';
import { quoted, SOURCE_NAMES, ZENQUOTES_URL } from '../quotes';
import type { Quote, Theme } from '../types';

export default function QuoteFace({ quote, theme }: { quote: Quote; theme: Theme }) {
  const { box, text } = useFitText(64, 16);
  const tag: React.CSSProperties = {
    position: 'absolute', left: 16, bottom: 14, padding: '3px 10px', borderRadius: 999,
    background: theme.chip, color: theme.sub, fontSize: 11, fontWeight: 600, textDecoration: 'none',
  };
  return (
    // Clear of the user menu on the right, and as much on the left to stay centered.
    <figure style={{ margin: 0, flex: 1, minHeight: 0, padding: '0 64px', display: 'flex', flexDirection: 'column', gap: 8, textAlign: 'center' }}>
      <div ref={box} style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div ref={text} style={{ fontFamily: "'Instrument Serif', serif", lineHeight: 1.15, textWrap: 'balance', overflowWrap: 'anywhere' } as React.CSSProperties}>
          {quoted(quote.text)}
        </div>
      </div>
      <figcaption style={{ fontSize: 15, color: theme.sub, padding: '0 90px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minHeight: 22 }}>
        <span style={{ fontWeight: 600, color: theme.text }}>{quote.author}</span>
        {quote.author && quote.work && ', '}
        <i>{quote.work}</i>
      </figcaption>
      {quote.source === 'zenquotes'
        ? <a href={ZENQUOTES_URL} target="_blank" rel="noreferrer" style={{ ...tag, zIndex: 2, textDecoration: 'underline' }}>ZenQuotes API</a>
        : <span style={tag}>{SOURCE_NAMES[quote.source]}</span>}
    </figure>
  );
}
