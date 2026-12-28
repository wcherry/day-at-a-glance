import { useState, FormEvent } from 'react';
import { login } from '../api';
import { AuthCard, AuthError, AuthField, AuthSubmit } from './AuthCard';

interface Props {
  onLogin: () => void;
}

export default function LoginPage({ onLogin }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [twoFactor, setTwoFactor] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { requiresTwoFactor } = await login(email, password, totpCode.trim() || undefined);
      if (requiresTwoFactor) setTwoFactor(true);
      else onLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard subtitle="Sign in to your account">
      <form onSubmit={handleSubmit}>
        <AuthField label="Email" type="email" value={email} onChange={setEmail} placeholder="you@example.com" autoComplete="email" />
        <AuthField label="Password" type="password" value={password} onChange={setPassword} placeholder="••••••••" autoComplete="current-password" />
        {twoFactor && (
          <AuthField label="Two-factor code" type="text" autoFocus value={totpCode} onChange={setTotpCode} placeholder="123456" autoComplete="one-time-code" />
        )}
        <AuthError message={error} />
        <AuthSubmit loading={loading} label="Sign in" loadingLabel="Signing in…" />
      </form>
    </AuthCard>
  );
}
