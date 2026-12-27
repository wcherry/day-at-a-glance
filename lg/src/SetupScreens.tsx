import { useCallback, useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import QRCode from 'react-qr-code';
import type { Account, Saved } from './account';
import { leaveApp } from './bus';
import { useRemote } from './remote';
import { canChangeServer, findServer, saveServer } from './server';
import { Setup } from './setup';
import { Button, Message } from './ui';
import type { Vault } from './vault';

/** Asked once, unless the app was built with its server's address. */
export function ServerScreen({ initial, onDone, onBack }: { initial: string; onDone: (server: string) => void; onBack: () => void }) {
  const [address, setAddress] = useState(initial);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useRemote(onBack);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !address.trim()) return;
    setBusy(true);
    setProblem('');
    const server = await findServer(address);
    setBusy(false);
    if (!server) { setProblem('There’s no dashboard at that address, or this TV can’t reach it.'); return; }
    saveServer(server);
    onDone(server);
  };
  return (
    <main className="message">
      <h1>Where is your dashboard?</h1>
      <p>Type the address you open it at in a browser.</p>
      <form className="entry" onSubmit={(e) => void submit(e)}>
        <input autoFocus type="url" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="dashboard.example.com" autoCapitalize="none" spellCheck={false} />
        <button className="pill" type="submit">{busy ? 'Checking…' : 'Connect'}</button>
      </form>
      <p className="problem">{problem}</p>
    </main>
  );
}

export function SetupScreen({ server, vault, tvName, onDone, onChangeServer }: {
  server: string; vault: Vault<Saved>; tvName: string; onDone: (a: Account) => void; onChangeServer: () => void;
}) {
  const [setup] = useState(() => new Setup(server, vault, tvName));
  const state = useSyncExternalStore(useCallback((changed) => { setup.onChange = changed; return () => { setup.onChange = () => {}; }; }, [setup]), () => setup.state);
  useEffect(() => {
    const onVisible = () => { if (document.hidden) setup.hide(); else void setup.show(); };
    onVisible();
    document.addEventListener('visibilitychange', onVisible);
    return () => { document.removeEventListener('visibilitychange', onVisible); setup.hide(); };
  }, [setup]);
  useEffect(() => { if (state.step === 'done') onDone(state.account); }, [state, onDone]);
  useRemote(() => { if (state.step === 'confirm') void setup.cancel(); else if (state.step !== 'saving') leaveApp(); });
  const change = canChangeServer && <Button onClick={onChangeServer}>Change server</Button>;

  switch (state.step) {
    case 'showing':
      return (
        <main className="code">
          <div>
            <h1>Sign in with your phone</h1>
            <ol>
              <li>Scan this code with your phone’s camera.</li>
              <li>Check that your phone shows <b>{state.code}</b>.</li>
              <li>Sign in to your Neutrino account.</li>
            </ol>
            <p className="dim">Your phone must be able to reach {server.replace(/^https?:\/\//, '')}.</p>
            {change && <div className="buttons">{change}</div>}
          </div>
          <div className="qr"><QRCode value={state.url} size={560} /></div>
        </main>
      );
    case 'confirm':
      return (
        <Message title="Is this your account?" detail={state.account.email}>
          <Button first onClick={() => void setup.confirm()}>Yes, finish setup</Button>
          <Button onClick={() => void setup.cancel()}>No, cancel</Button>
        </Message>
      );
    case 'failed': return <Message title="This TV wasn’t set up" detail={state.message}><Button first onClick={() => void setup.show()}>Try again</Button>{change}</Message>;
    case 'unsupported': return <Message title="This TV can’t be set up" detail={state.message} />;
    case 'saving': return <Message title="Setting up…" busy />;
    default: return <Message title="Getting ready…" busy />;
  }
}

export function Unreadable({ onRetry, onReset }: { onRetry: () => void; onReset: () => void }) {
  useRemote(leaveApp);
  return (
    <Message title="Couldn’t open this TV’s saved account" detail="Try again, or set the TV up from the start.">
      <Button first onClick={onRetry}>Try again</Button>
      <Button onClick={onReset}>Set up again</Button>
    </Message>
  );
}
