import nacl from 'tweetnacl';
import { BusError, call } from './bus';

const KEYS = 'com.webos.service.keymanager3', NAME = 'daagtv.vault', STORED = 'daagtv.vault';
const CIPHER = { type: 'AES', size: 256, mode: ['CBC'], padding: ['PKCS7'] };
const KEY_EXISTS = -10002, NO_SUCH_KEY = -10001;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

interface Stored { v: 1; iv: string; key: string; nonce: string; box: string }

/** This TV cannot protect a key: `keymanager3` arrived in webOS 24. */
export class NoSecureStorage extends Error {
  readonly reason: unknown;
  constructor(reason: unknown) {
    super('This TV can’t protect your sign-in. Day at a Glance needs webOS 24 or later.');
    this.name = 'NoSecureStorage';
    this.reason = reason;
  }
}

/**
 * The session, at rest, as Neutrino Photos for LG keeps its own. It is sealed with a random key, and
 * that key is wrapped by one that stays in the TV's secure hardware. Two layers because the session is
 * saved again at every token refresh, and because AES-CBC does not notice tampering: a wrapped key that
 * was changed unwraps to one that opens nothing.
 */
export class Vault<T> {
  private key: Uint8Array | null = null;
  private wrapped: Pick<Stored, 'iv' | 'key'> | null = null;

  /** Throws `NoSecureStorage` if this TV has none. Checked before setup starts, not after the phone has signed in. */
  async prepare(): Promise<void> {
    try {
      await call(`${KEYS}/generateKey`, { name: NAME, params: { ...CIPHER, purpose: ['encrypt', 'decrypt'] } });
    } catch (e) {
      if (!(e instanceof BusError && e.code === KEY_EXISTS)) throw new NoSecureStorage(e);
    }
  }

  async save(value: T): Promise<void> {
    if (!this.key || !this.wrapped) {
      const key = nacl.randomBytes(nacl.secretbox.keyLength);
      const { handle, iv } = await call(`${KEYS}/begin`, { name: NAME, params: { ...CIPHER, purpose: ['encrypt'] } }) as { handle: string; iv: string };
      const { output } = await call(`${KEYS}/finish`, { handle, data: toBase64(key) }) as { output: string };
      if (!iv || !output) throw new NoSecureStorage('no iv or output');
      this.key = key;
      this.wrapped = { iv, key: output };
    }
    const nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
    const box = nacl.secretbox(new TextEncoder().encode(JSON.stringify(value)), nonce, this.key);
    const stored: Stored = { v: 1, ...this.wrapped, nonce: toBase64(nonce), box: toBase64(box) };
    localStorage.setItem(STORED, JSON.stringify(stored));
  }

  /** What was saved, or null if nothing was or it can no longer be opened. A bus that fails throws: that is not an empty vault. */
  async load(): Promise<T | null> {
    const raw = localStorage.getItem(STORED);
    if (!raw) return null;
    let output: string, stored: Stored;
    try { stored = JSON.parse(raw); } catch { return null; }
    try {
      const { handle } = await call(`${KEYS}/begin`, { name: NAME, params: { ...CIPHER, purpose: ['decrypt'], iv: stored.iv } }) as { handle: string };
      ({ output } = await call(`${KEYS}/finish`, { handle, data: stored.key }) as { output: string });
    } catch (e) {
      if (e instanceof BusError && e.code === NO_SUCH_KEY) return null;
      throw e;
    }
    try {
      const key = fromBase64(output), bytes = nacl.secretbox.open(fromBase64(stored.box), fromBase64(stored.nonce), key);
      if (!bytes) return null;
      this.key = key;
      this.wrapped = { iv: stored.iv, key: stored.key };
      return JSON.parse(new TextDecoder().decode(bytes)) as T;
    } catch {
      return null;
    }
  }

  /** Erases what was saved, then the hardware key, without which a leftover copy opens nothing. */
  async erase(): Promise<void> {
    localStorage.removeItem(STORED);
    this.key?.fill(0);
    this.key = this.wrapped = null;
    await call(`${KEYS}/removeKey`, { name: NAME }).catch(() => {});
  }
}
