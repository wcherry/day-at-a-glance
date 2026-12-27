import { useCallback, useEffect, useState } from 'react';
import { Account, type Saved } from './account';
import { leaveApp } from './bus';
import { Dashboard } from './Dashboard';
import { savedServer } from './server';
import { ServerScreen, SetupScreen, Unreadable } from './SetupScreens';
import { Message } from './ui';
import type { Vault } from './vault';

export function App({ vault, tvName }: { vault: Vault<Saved>; tvName: string }) {
  const [account, setAccount] = useState<Account | 'loading' | 'unreadable' | 'removing' | null>('loading');
  const [server, setServer] = useState(savedServer);
  const [changing, setChanging] = useState(false);

  const adopt = useCallback((a: Account) => {
    a.onEnded = () => setAccount(null);
    setAccount(a);
  }, []);
  const restore = useCallback(async () => {
    setAccount('loading');
    try {
      const saved = await Account.restore(vault);
      if (saved) adopt(saved); else setAccount(null);
    } catch (e) {
      console.error('restore', e);
      setAccount('unreadable');
    }
  }, [vault, adopt]);
  useEffect(() => { void restore(); }, [restore]);

  if (account === 'loading') return <Message title="Getting ready…" busy />;
  if (account === 'removing') return <Message title="Removing…" busy />;
  if (account === 'unreadable') return <Unreadable onRetry={() => void restore()} onReset={() => void vault.erase().then(() => setAccount(null))} />;
  if (account) return <Dashboard account={account} onRemove={() => { setAccount('removing'); void account.leave().finally(() => setAccount(null)); }} />;
  if (!server || changing) {
    return <ServerScreen initial={server ?? ''} onBack={() => { if (server) setChanging(false); else leaveApp(); }} onDone={(s) => { setServer(s); setChanging(false); }} />;
  }
  return <SetupScreen key={server} server={server} vault={vault} tvName={tvName} onDone={adopt} onChangeServer={() => setChanging(true)} />;
}
