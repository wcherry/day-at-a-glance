import { useEffect, useState, FormEvent } from 'react';
import { fetchPairing, loginTv } from '../api';
import { AuthCard, AuthError, AuthField, AuthSubmit } from './AuthCard';

/** What a phone opens by scanning the code on a TV: signs in that TV, not this browser. */
export default function TvLinkPage({ code }: { code: string }) {
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [expired, setExpired] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [twoFactor, setTwoFactor] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetchPairing(code).then(
      p => setDeviceName(p.deviceName),
      err => setExpired(err instanceof Error ? err.message : 'This code could not be checked.'),
    );
  }, [code]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { requiresTwoFactor } = await loginTv(code, { email, password, totpCode: totpCode.trim() || undefined });
      if (requiresTwoFactor) setTwoFactor(true);
      else setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  }

  if (expired) return <AuthCard subtitle={expired}>{null}</AuthCard>;
  if (!deviceName) return <AuthCard subtitle="Checking the code…">{null}</AuthCard>;
  if (done) return <AuthCard subtitle={`Almost done. Confirm your account on ${deviceName}, then close this page.`}>{null}</AuthCard>;
  return (
    <AuthCard subtitle={<>Sign in on {deviceName}. Continue only if it is showing the code <strong>{code}</strong>.</>}>
      <form onSubmit={handleSubmit}>
        <AuthField label="Email" type="email" value={email} onChange={setEmail} placeholder="you@example.com" autoComplete="email" />
        <AuthField label="Password" type="password" value={password} onChange={setPassword} placeholder="••••••••" autoComplete="current-password" />
        {twoFactor && (
          <AuthField label="Two-factor code" type="text" autoFocus value={totpCode} onChange={setTotpCode} placeholder="123456" autoComplete="one-time-code" />
        )}
        <AuthError message={error} />
        <AuthSubmit loading={loading} label="Sign in this TV" loadingLabel="Signing in…" />
      </form>
    </AuthCard>
  );
}
