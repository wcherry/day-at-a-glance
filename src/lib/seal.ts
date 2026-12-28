import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

// Credentials for other services are kept with the user's settings at Neutrino, readable only with
// the CREDENTIALS_KEY of this server. Changing the key means connecting those services again.

const key = () => {
  const secret = process.env.CREDENTIALS_KEY;
  return secret ? createHash("sha256").update(secret).digest() : null;
};

export const canSeal = (): boolean => key() !== null;

/** `purpose` must be the same when it is opened. */
export function seal(text: string, purpose: string): string {
  const k = key();
  if (!k) throw new Error("CREDENTIALS_KEY not configured");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv).setAAD(Buffer.from(purpose));
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/** Null if it was sealed under another key, or is not a sealed text at all. */
export function unseal(sealed: unknown, purpose: string): string | null {
  const k = key();
  if (!k || typeof sealed !== "string") return null;
  try {
    const all = Buffer.from(sealed, "base64");
    const decipher = createDecipheriv("aes-256-gcm", k, all.subarray(0, 12), { authTagLength: 16 })
      .setAAD(Buffer.from(purpose)).setAuthTag(all.subarray(12, 28));
    return Buffer.concat([decipher.update(all.subarray(28)), decipher.final()]).toString("utf8");
  } catch { return null; }
}
