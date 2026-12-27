import type { InputHTMLAttributes, ReactNode } from 'react';

/** The page that both sign-in forms sit on: this browser's, and a TV's. */
export function AuthCard({ subtitle, children }: { subtitle: ReactNode; children: ReactNode }) {
  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'linear-gradient(135deg, #0d1117 0%, #161b27 50%, #0d1117 100%)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    }}>
      {/* Subtle ambient blobs */}
      <div style={{
        position: 'absolute', width: 480, height: 480,
        borderRadius: '50%', top: '10%', left: '15%',
        background: 'radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute', width: 360, height: 360,
        borderRadius: '50%', bottom: '10%', right: '15%',
        background: 'radial-gradient(circle, rgba(99,102,241,0.10) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      <div style={{
        position: 'relative', zIndex: 1,
        width: 'calc(100% - 32px)', maxWidth: 400,
        background: 'rgba(255,255,255,0.04)',
        backdropFilter: 'blur(24px) saturate(140%)',
        WebkitBackdropFilter: 'blur(24px) saturate(140%)',
        border: '1px solid rgba(255,255,255,0.10)',
        borderRadius: 20,
        boxShadow: '0 24px 64px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.12)',
        padding: '40px 36px 36px',
      }}>
        {/* Logo / title */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            width: 48, height: 48, borderRadius: 14,
            background: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px',
            boxShadow: '0 4px 20px rgba(99,102,241,0.4)',
          }}>
            <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#f0f6ff', letterSpacing: -0.3 }}>
            Day at a Glance
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'rgba(160,180,210,0.8)' }}>
            {subtitle}
          </p>
        </div>

        {children}
      </div>
    </div>
  );
}

export function AuthField({ label, onChange, ...input }: { label: string; onChange: (value: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'>) {
  return (
    <label style={{ display: 'block', marginBottom: 18 }}>
      <span style={labelStyle}>{label}</span>
      <input
        required
        {...input}
        onChange={e => onChange(e.target.value)}
        style={inputStyle}
        onFocus={e => Object.assign(e.currentTarget.style, inputFocusStyle)}
        onBlur={e => Object.assign(e.currentTarget.style, inputBlurStyle)}
      />
    </label>
  );
}

export function AuthError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div style={{
      marginTop: -4,
      padding: '10px 14px',
      background: 'rgba(239,68,68,0.12)',
      border: '1px solid rgba(239,68,68,0.3)',
      borderRadius: 10,
      fontSize: 13,
      color: '#fca5a5',
    }}>
      {message}
    </div>
  );
}

export function AuthSubmit({ loading, label, loadingLabel }: { loading: boolean; label: string; loadingLabel: string }) {
  return (
    <button
      type="submit"
      disabled={loading}
      style={{
        marginTop: 6,
        width: '100%',
        padding: '13px 0',
        background: loading
          ? 'rgba(99,102,241,0.4)'
          : 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)',
        border: 'none',
        borderRadius: 12,
        color: '#fff',
        fontSize: 15,
        fontWeight: 600,
        cursor: loading ? 'not-allowed' : 'pointer',
        fontFamily: 'inherit',
        boxShadow: loading ? 'none' : '0 4px 16px rgba(99,102,241,0.35)',
        transition: 'opacity 0.15s, box-shadow 0.15s',
        opacity: loading ? 0.7 : 1,
      }}
    >
      {loading ? loadingLabel : label}
    </button>
  );
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  color: 'rgba(160,180,210,0.85)',
  marginBottom: 7,
  letterSpacing: 0.3,
  textTransform: 'uppercase',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '11px 14px',
  background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(255,255,255,0.12)',
  borderRadius: 10,
  color: '#f0f6ff',
  fontSize: 14,
  fontFamily: 'inherit',
  outline: 'none',
  transition: 'border-color 0.15s, background 0.15s',
};

const inputFocusStyle: React.CSSProperties = {
  borderColor: 'rgba(99,102,241,0.7)',
  background: 'rgba(255,255,255,0.09)',
};

const inputBlurStyle: React.CSSProperties = {
  borderColor: 'rgba(255,255,255,0.12)',
  background: 'rgba(255,255,255,0.06)',
};
