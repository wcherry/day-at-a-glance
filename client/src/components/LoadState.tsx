import type { ReactNode } from 'react';
import { Explained } from '../api';
import type { Theme } from '../types';

interface LoadStateProps { of: { data: unknown; failed: boolean; error: unknown }; what: string; theme: Theme }

/** In place of a widget's content until it has any. Says so if it can't be had, which is not the same as there being none. */
export function Waiting({ of, what, theme, children }: LoadStateProps & { children?: ReactNode }) {
  return (
    <div role="status" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: 13, color: theme.sub }}>
      {!of.failed ? 'Loading…' : of.error instanceof Explained ? of.error.message : `Couldn’t load ${what}. Trying again shortly.`}
      {of.failed && children}
    </div>
  );
}

/** Beside content that is still shown but could not be brought up to date. */
export function Stale({ of, what, theme }: LoadStateProps) {
  if (!of.failed || of.data === null) return null;
  return <span role="status" title={`Couldn’t update ${what}. Trying again shortly.`} style={{ fontSize: 11, fontWeight: 600, color: theme.accent }}>Not up to date</span>;
}
