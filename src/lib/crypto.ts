import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM encryption for secrets stored in the database (OAuth tokens).
 * The key comes from ENCRYPTION_KEY: 32 random bytes, base64-encoded
 * (`openssl rand -base64 32`).
 */

const VERSION = "v1";

export class MissingEncryptionKeyError extends Error {
  constructor() {
    super("ENCRYPTION_KEY is not set (or isn't 32 bytes of base64). See the README.");
    this.name = "MissingEncryptionKeyError";
  }
}

export function encryptionKey(raw = process.env.ENCRYPTION_KEY): Buffer {
  const key = raw ? Buffer.from(raw, "base64") : Buffer.alloc(0);
  if (key.length !== 32) throw new MissingEncryptionKeyError();
  return key;
}

export function hasEncryptionKey(raw = process.env.ENCRYPTION_KEY): boolean {
  try {
    encryptionKey(raw);
    return true;
  } catch {
    return false;
  }
}

export function encrypt(plaintext: string, key: Buffer = encryptionKey()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64"), tag.toString("base64"), data.toString("base64")].join(
    ":",
  );
}

export function decrypt(payload: string, key: Buffer = encryptionKey()): string {
  const [version, iv, tag, data] = payload.split(":");
  if (version !== VERSION || !iv || !tag || data === undefined)
    throw new Error("Unrecognised ciphertext");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString(
    "utf8",
  );
}
