import type { ReactNode } from 'react';

/** The pointer and the arrows share one highlight. */
export function Button({ first, className, onClick, children }: { first?: boolean; className?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button className={className ?? 'pill'} autoFocus={first} {...(first ? { 'data-first': '' } : {})}
      onMouseEnter={(e) => e.currentTarget.focus({ preventScroll: true })} onClick={onClick}>{children}</button>
  );
}

export function Message({ title, detail, busy, children }: { title: string; detail?: string; busy?: boolean; children?: ReactNode }) {
  return (
    <main className="message">
      {busy && <div className="spinner" />}
      <h1>{title}</h1>
      {detail && <p>{detail}</p>}
      {children && <div className="buttons" key={title}>{children}</div>}
    </main>
  );
}
