import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  MissingEncryptionKeyError,
  decrypt,
  encrypt,
  encryptionKey,
  hasEncryptionKey,
} from "./crypto";

const key = randomBytes(32);

describe("crypto", () => {
  it("round-trips and uses a fresh IV each time", () => {
    const a = encrypt("ya29.secret-token", key);
    const b = encrypt("ya29.secret-token", key);
    expect(a).not.toBe(b);
    expect(a).not.toContain("secret");
    expect(decrypt(a, key)).toBe("ya29.secret-token");
  });

  it("detects tampering and the wrong key", () => {
    const payload = encrypt("token", key);
    const parts = payload.split(":");
    const tampered = [...parts.slice(0, 3), Buffer.from("xxxxx").toString("base64")].join(":");
    expect(() => decrypt(tampered, key)).toThrow();
    expect(() => decrypt(payload, randomBytes(32))).toThrow();
    expect(() => decrypt("garbage", key)).toThrow();
  });

  it("validates the configured key", () => {
    expect(() => encryptionKey(undefined)).toThrow(MissingEncryptionKeyError);
    expect(() => encryptionKey("c2hvcnQ=")).toThrow(MissingEncryptionKeyError);
    expect(hasEncryptionKey(key.toString("base64"))).toBe(true);
    expect(hasEncryptionKey("")).toBe(false);
  });
});
