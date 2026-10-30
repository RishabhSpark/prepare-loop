import { describe, expect, it } from "vitest";
import { formatRequestError } from "./request-error";

const context = { routePath: "/app/(app)/dsa", routeType: "render" };

describe("formatRequestError", () => {
  it("logs one JSON line without the query string", () => {
    const line = formatRequestError(
      Object.assign(new Error("boom"), { digest: "d123" }),
      { path: "/api/auth/callback/google?code=SECRET&state=x", method: "GET" },
      context,
    );
    expect(line).not.toContain("\n");
    expect(line).not.toContain("SECRET");
    expect(JSON.parse(line)).toMatchObject({
      level: "error",
      method: "GET",
      path: "/api/auth/callback/google",
      route: "/app/(app)/dsa",
      type: "render",
      digest: "d123",
      error: "boom",
    });
  });

  it("copes with a thrown non-Error", () => {
    const parsed = JSON.parse(formatRequestError("nope", { path: "/x", method: "POST" }, context));
    expect(parsed.error).toBe("nope");
  });
});
