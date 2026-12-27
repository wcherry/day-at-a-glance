import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import type { Theme } from '../types';

interface Props {
  name: string;
  theme: Theme;
  children: ReactNode;
}

// Contains a render failure to a single widget instead of blanking the dashboard.
export default class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[${this.props.name}] widget crashed`, error, info.componentStack);
  }

  render() {
    const { name, theme, children } = this.props;
    if (!this.state.failed) return children;
    return (
      <div role="alert" style={{
        height: '100%', borderRadius: 24, padding: 20,
        background: theme.glassBg, color: theme.text, fontSize: 13,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10,
      }}>
        <span>{name} couldn't be displayed</span>
        <button onClick={() => this.setState({ failed: false })} style={{
          background: theme.chip, border: `1px solid ${theme.glassBorder}`,
          borderRadius: 999, padding: '5px 14px', fontSize: 11, fontWeight: 600,
          cursor: 'pointer', color: theme.text,
        }}>↻ Retry</button>
      </div>
    );
  }
}
