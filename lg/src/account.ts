import { configureApi, getAuthUser, logout, onSessionExpired, storeSession } from '../../client/src/api';
import type { Vault } from './vault';

export interface Saved { v: 1; server: string; items: Record<string, string> }

/**
 * This TV's session with the dashboard's server. The shared API code keeps its tokens here, in memory,
 * until `keep`: nothing is stored before the person at the TV has confirmed the account.
 */
export class Account {
  readonly server: string;
  private readonly items: Map<string, string>;
  private vault: Vault<Saved> | null = null;
  private saving: Promise<void> | null = null;
  /** Told when the server ends the session. By then this TV has forgotten the account. */
  onEnded: () => void = () => {};

  private constructor(server: string, items: Record<string, string> = {}) {
    this.server = server;
    this.items = new Map(Object.entries(items));
    configureApi({
      base: `${server}/api`,
      store: {
        getItem: (key) => this.items.get(key) ?? null,
        setItem: (key, value) => { this.items.set(key, value); this.changed(); },
        removeItem: (key) => { this.items.delete(key); },
      },
    });
    onSessionExpired(() => { void this.forget().then(() => this.onEnded()); });
  }

  static signedIn(server: string, session: { token: string; refresh_token: string; email: string }): Account {
    const account = new Account(server);
    storeSession(session.token, session.refresh_token, { id: '', email: session.email, is_admin: false });
    return account;
  }

  static async restore(vault: Vault<Saved>): Promise<Account | null> {
    const saved = await vault.load();
    if (saved?.v !== 1) return null;
    const account = new Account(saved.server, saved.items);
    account.vault = vault;
    return account;
  }

  get email(): string { return getAuthUser()?.email ?? ''; }

  private save(vault: Vault<Saved>): Promise<void> {
    return vault.save({ v: 1, server: this.server, items: Object.fromEntries(this.items) });
  }

  async keep(vault: Vault<Saved>): Promise<void> {
    await this.save(vault);
    this.vault = vault;
  }

  /** A refresh changes several items at once, so they are saved together, and one save at a time. */
  private changed(): void {
    if (!this.vault || this.saving) return;
    let before = '';
    const now = () => JSON.stringify([...this.items]);
    this.saving = (async () => {
      await Promise.resolve();
      while (this.vault && before !== now()) {
        before = now();
        // Not a reason to fail what it was for: the next refresh saves again.
        await this.save(this.vault).catch((e) => console.error('session not saved', e));
      }
    })().finally(() => { this.saving = null; });
  }

  private async forget(): Promise<void> {
    const vault = this.vault;
    this.vault = null;
    this.items.clear();
    // A save under way would put back what is about to be erased.
    await this.saving;
    await vault?.erase();
  }

  /** Signs this TV out on the server, as far as it can be reached, and forgets the account either way. */
  async leave(): Promise<void> {
    await logout();
    await this.forget();
  }
}
