import { useState, useEffect, useRef } from 'react';
import type { Theme } from '../types';
import { clearAuth, getAuthUser } from '../api';

interface User {
  id: number;
  name: string;
  email: string;
  initials: string;
  color: string;
}

const CURRENT_USER: User = {
  id: 1,
  name: 'William Cherry',
  email: 'wcherry69@gmail.com',
  initials: 'WC',
  color: '#1976d2',
};

const OTHER_USERS: User[] = [
  { id: 2, name: 'Alex Rivera',  email: 'arivera@example.com', initials: 'AR', color: '#d97a3a' },
  { id: 3, name: 'Sam Torres',   email: 'storres@example.com', initials: 'ST', color: '#2aa898' },
  { id: 4, name: 'Jordan Lee',   email: 'jlee@example.com',    initials: 'JL', color: '#7a4ad8' },
];

export default function UserMenu({ theme, onLogout, onRefresh }: { theme: Theme; onLogout?: () => void; onRefresh?: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const authUser = getAuthUser();
  const currentUser: User = authUser
    ? {
        id: 1,
        name: authUser.email?.split('@')[0] ?? authUser.email ?? '',
        email: authUser.email ?? '',
        initials: (authUser.email ?? '??').slice(0, 2).toUpperCase(),
        color: '#1976d2',
      }
    : CURRENT_USER;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const dropdownGlass: React.CSSProperties = {
    position: 'absolute',
    top: 'calc(100% + 8px)',
    right: 0,
    width: 248,
    background: theme.glassBg,
    backdropFilter: 'blur(24px) saturate(160%)',
    WebkitBackdropFilter: 'blur(24px) saturate(160%)',
    border: `1px solid ${theme.glassBorder}`,
    borderRadius: 16,
    boxShadow: '0 8px 32px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.35)',
    color: theme.text,
    overflow: 'hidden',
  };

  return (
    <div ref={ref} style={{ position: 'fixed', top: 18, right: 18, zIndex: 200 }}>
      {/* Avatar button */}
      <button
        onClick={() => setOpen(o => !o)}
        aria-label="User menu"
        style={{
          width: 42, height: 42, borderRadius: '50%',
          background: currentUser.color,
          border: `2px solid ${open ? theme.glassBorder : 'rgba(255,255,255,0.35)'}`,
          cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontSize: 14, fontWeight: 700, fontFamily: 'inherit',
          boxShadow: open
            ? `0 0 0 3px ${currentUser.color}55, 0 4px 16px rgba(0,0,0,0.25)`
            : '0 2px 12px rgba(0,0,0,0.22)',
          transition: 'box-shadow 0.15s',
          flexShrink: 0,
        }}
      >
        {currentUser.initials}
      </button>

      {open && (
        <div style={dropdownGlass}>
          {/* Current user */}
          <div style={{ padding: '14px 16px 12px', borderBottom: `1px solid ${theme.glassBorder}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar user={currentUser} size={36} fontSize={13} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {currentUser.name}
                </div>
                <div style={{ fontSize: 11, color: theme.sub, marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {currentUser.email}
                </div>
              </div>
            </div>
          </div>

          {/* Refresh / Logout */}
          <div style={{ padding: '6px 0' }}>
            <MenuItem theme={theme} icon={<RefreshIcon />} onClick={() => { setOpen(false); onRefresh?.(); }}>
              Refresh
            </MenuItem>
            <MenuItem theme={theme} icon={<LogoutIcon />} onClick={() => { clearAuth(); setOpen(false); onLogout?.(); }}>
              Logout
            </MenuItem>
          </div>

          {/* Switch User */}
          <div style={{ borderTop: `1px solid ${theme.glassBorder}` }}>
            <div style={{
              padding: '8px 16px 4px',
              fontSize: 10, fontWeight: 700, letterSpacing: 1.2,
              textTransform: 'uppercase', color: theme.sub,
              pointerEvents: 'none',
            }}>
              Switch User
            </div>
            {OTHER_USERS.map(user => (
              <MenuItem
                key={user.id}
                theme={theme}
                icon={<Avatar user={user} size={24} fontSize={10} />}
                onClick={() => setOpen(false)}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user.name}
                </span>
              </MenuItem>
            ))}
          </div>

          {/* Settings */}
          <div style={{ borderTop: `1px solid ${theme.glassBorder}`, padding: '6px 0' }}>
            <MenuItem theme={theme} icon={<SettingsIcon />} onClick={() => setOpen(false)}>
              Settings
            </MenuItem>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Shared sub-components ─────────────────────────────────────

function Avatar({ user, size, fontSize }: { user: User; size: number; fontSize: number }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: user.color,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#fff', fontSize, fontWeight: 700,
    }}>
      {user.initials}
    </div>
  );
}

function MenuItem({
  children, theme, icon, onClick,
}: {
  children: React.ReactNode;
  theme: Theme;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  const [hover, setHover] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 10,
        width: '100%', padding: '8px 16px',
        background: hover ? theme.chip : 'transparent',
        border: 'none', cursor: 'pointer',
        color: theme.text, fontSize: 13, fontWeight: 500,
        textAlign: 'left', fontFamily: 'inherit',
        transition: 'background 0.12s',
      }}
    >
      {icon}
      {children}
    </button>
  );
}

function RefreshIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <polyline points="23 4 23 10 17 10" />
      <polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
