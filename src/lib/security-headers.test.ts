import { describe, expect, it } from "vitest";
import { securityHeaders } from "./security-headers";

const value = (headers: { key: string; value: string }[], key: string) =>
  headers.find((h) => h.key === key)?.value;

describe("securityHeaders", () => {
  it("locks production down to our own origin and forbids framing", () => {
    const csp = value(securityHeaders(true), "Content-Security-Policy")!;
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toMatch(/script-src[^;]*https?:/);
  });

  it("leaves the CSP off in development, where hot reload needs eval", () => {
    expect(value(securityHeaders(false), "Content-Security-Policy")).toBeUndefined();
  });

  it("always sends the other headers", () => {
    for (const production of [true, false]) {
      const headers = securityHeaders(production);
      expect(value(headers, "X-Content-Type-Options")).toBe("nosniff");
      expect(value(headers, "X-Frame-Options")).toBe("DENY");
      expect(value(headers, "Strict-Transport-Security")).toContain("max-age=");
      expect(value(headers, "Referrer-Policy")).toBeDefined();
    }
  });
});
