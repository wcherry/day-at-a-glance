import { Account, type Saved } from './account';
import { fetchSoon } from './server';
import { NoSecureStorage, type Vault } from './vault';

const POLL_MILLIS = 2000;

export type SetupState =
  | { step: 'starting' }
  | { step: 'showing'; code: string; url: string }
  | { step: 'confirm'; account: Account }
  | { step: 'saving' }
  | { step: 'done'; account: Account }
  | { step: 'failed'; message: string }
  | { step: 'unsupported'; message: string };

interface Offer { code: string; secret: string; expiresIn: number }
const wait = (millis: number) => new Promise((r) => setTimeout(r, millis));

/** Signing in from a phone: shows a code, and asks the server for the session until the phone has made one. */
export class Setup {
  state: SetupState = { step: 'starting' };
  onChange: () => void = () => {};
  /** Which showing is current. One that was hidden stops asking. */
  private round = 0;
  private readonly server: string;
  private readonly vault: Vault<Saved>;
  private readonly deviceName: string;

  constructor(server: string, vault: Vault<Saved>, deviceName: string) {
    this.server = server;
    this.vault = vault;
    this.deviceName = deviceName;
  }

  private set(state: SetupState): void { this.state = state; this.onChange(); }

  private post(path: string, body: object): Promise<Response> {
    return fetchSoon(`${this.server}/api/tv${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }

  /** Shows a new code, unless a phone has already answered. */
  async show(): Promise<void> {
    if (['confirm', 'saving', 'done'].includes(this.state.step)) return;
    const round = ++this.round, current = () => round === this.round;
    this.set({ step: 'starting' });
    try {
      await this.vault.prepare();
      while (current()) {
        const response = await this.post('/pairings', { deviceName: this.deviceName });
        if (!response.ok) throw new Error(`pairings: ${response.status}`);
        const offer = await response.json() as Offer;
        if (!current()) return;
        this.set({ step: 'showing', code: offer.code, url: `${this.server}/tv/${offer.code}` });
        await this.poll(offer, current);
      }
    } catch (e) {
      console.error('setup', e);
      if (!current()) return;
      if (e instanceof NoSecureStorage) this.set({ step: 'unsupported', message: e.message });
      else this.set({ step: 'failed', message: 'The dashboard’s server can’t be reached. Check this TV’s connection.' });
    }
  }

  /** Until the phone has signed in, or the code runs out. */
  private async poll({ code, secret, expiresIn }: Offer, current: () => boolean): Promise<void> {
    const end = Date.now() + expiresIn * 1000;
    while (current() && Date.now() < end) {
      await wait(POLL_MILLIS);
      if (!current()) return;
      // One lost request is no reason to change the code someone is scanning.
      const response = await this.post(`/pairings/${code}/claim`, { secret }).catch(() => null);
      if (response?.status === 200) {
        const account = Account.signedIn(this.server, await response.json());
        // Kept even if this showing was hidden meanwhile: the server hands a session over only once.
        this.round++;
        this.set({ step: 'confirm', account });
        return;
      }
      if (response && response.status >= 400 && response.status < 500) return;
    }
  }

  hide(): void { this.round++; }

  async confirm(): Promise<void> {
    if (this.state.step !== 'confirm') return;
    const { account } = this.state;
    this.set({ step: 'saving' });
    try {
      await account.keep(this.vault);
      this.set({ step: 'done', account });
    } catch (e) {
      console.error('setup', e);
      await account.leave();
      this.set({ step: 'failed', message: 'This TV couldn’t save your sign-in.' });
    }
  }

  async cancel(): Promise<void> {
    if (this.state.step !== 'confirm') return;
    const { account } = this.state;
    this.set({ step: 'starting' });
    await account.leave();
    await this.show();
  }
}
