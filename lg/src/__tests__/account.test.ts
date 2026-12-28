import { beforeEach, expect, it, vi } from 'vitest';

/** The TV's hardware keys, near enough: wraps by reversing. */
let hardware: boolean;
class Bridge {
  onservicecallback = (_: string) => {};
  cancel() {}
  call(uri: string, payload: string) {
    const p = JSON.parse(payload), method = uri.split('/').pop();
    const flip = (s: string) => btoa([...atob(s)].reverse().join(''));
    const answer = method === 'generateKey' ? (hardware ? { errorCode: -10002, returnValue: false } : ((hardware = true), { returnValue: true }))
      : method === 'removeKey' ? ((hardware = false), { returnValue: true })
      : !hardware ? { errorCode: -10001, returnValue: false }
      : method === 'begin' ? { handle: 'h', iv: 'iv', returnValue: true } : { output: flip(p.data), returnValue: true };
    queueMicrotask(() => this.onservicecallback(JSON.stringify(answer)));
  }
}

const disk = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); } });
vi.stubGlobal('window', { PalmServiceBridge: Bridge });
const { Account } = await import('../account');
const { Vault } = await import('../vault');
const { fetchCalendar } = await import('../../../client/src/api');
type Saved = import('../account').Saved;

// The hyphens can't occur in base64, so the sealed session never contains this by chance.
const SESSION = { token: 'old', refresh_token: 'refresh-token-1', email: 'someone' };
const settle = () => new Promise((r) => setTimeout(r, 20));
let answers: Record<string, () => Response>;
let asked: string[];
beforeEach(() => {
  hardware = false;
  disk.clear();
  asked = [];
  vi.stubGlobal('fetch', async (url: string) => { const path = url.replace('http://home/api', '').split('?')[0]; asked.push(path); return answers[path](); });
});

async function kept() {
  const vault = new Vault<Saved>();
  await vault.prepare();
  const account = Account.signedIn('http://home', SESSION);
  expect(disk.size).toBe(0);
  await account.keep(vault);
  return account;
}

it('keeps the session sealed, and finds it again', async () => {
  await kept();
  expect([...disk.values()].join()).not.toContain(SESSION.refresh_token);
  const again = await Account.restore(new Vault());
  expect(again?.email).toBe('someone');
  expect(again?.server).toBe('http://home');
});

it('saves the tokens a refresh brings', async () => {
  await kept();
  let calls = 0;
  answers = {
    '/calendar': () => new Response('[]', { status: calls++ ? 200 : 401 }),
    '/auth/refresh': () => Response.json({ token: 'new', refresh_token: 'r2' }),
  };
  await fetchCalendar();
  await settle();
  const saved = await new Vault<Saved>().load();
  expect(saved?.items).toMatchObject({ authToken: 'new', refreshToken: 'r2' });
});

it('forgets the account when the server ends the session, but not when it is down', async () => {
  const account = await kept(), ended = vi.fn();
  account.onEnded = ended;
  answers = { '/calendar': () => new Response('', { status: 401 }), '/auth/refresh': () => new Response('', { status: 502 }) };
  await expect(fetchCalendar()).rejects.toThrow();
  await settle();
  expect(ended).not.toHaveBeenCalled();
  expect(disk.size).toBe(1);

  answers['/auth/refresh'] = () => new Response('', { status: 401 });
  await expect(fetchCalendar()).rejects.toThrow();
  await settle();
  expect(ended).toHaveBeenCalledOnce();
  expect(disk.size).toBe(0);
});

it('signs out on the server when removed, and leaves nothing behind', async () => {
  const account = await kept();
  answers = { '/auth/logout': () => new Response(null, { status: 204 }) };
  await account.leave();
  expect(asked).toEqual(['/auth/logout']);
  expect(disk.size).toBe(0);
  expect(hardware).toBe(false);
});

it('does not take a tampered vault for a session', async () => {
  await kept();
  const [[key, raw]] = disk;
  const stored = JSON.parse(raw);
  disk.set(key, JSON.stringify({ ...stored, box: btoa('x' + atob(stored.box).slice(1)) }));
  expect(await new Vault().load()).toBeNull();
});
