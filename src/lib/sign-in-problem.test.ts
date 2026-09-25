import { AdapterError, CallbackRouteError, InvalidCheck, MissingSecret } from "@auth/core/errors";
import { describe, expect, it } from "vitest";
import {
  classifySignInError,
  isSignInProblem,
  recordSignInError,
  withSignInDiagnosis,
} from "./sign-in-problem";

/** What oauth4webapi throws when the token endpoint answers with an OAuth error body. */
function responseBodyError(error: string) {
  const e = new Error("server responded with an error in the response body", {
    cause: { error, error_description: "…" },
  });
  e.name = "ResponseBodyError";
  return Object.assign(e, { error });
}

/** Wraps `cause` the way Auth.js does at runtime (its constructor types only admit strings). */
function wrap<T>(ErrorClass: new (message?: string) => T, cause: Error): T {
  return new ErrorClass(cause as unknown as string);
}

describe("classifySignInError", () => {
  it("recognises the failures Auth.js reports as Configuration", () => {
    expect(
      classifySignInError(new InvalidCheck("pkceCodeVerifier value could not be parsed")),
    ).toBe("cookie");
    expect(classifySignInError(wrap(CallbackRouteError, responseBodyError("invalid_client")))).toBe(
      "client",
    );
    expect(classifySignInError(wrap(CallbackRouteError, responseBodyError("invalid_grant")))).toBe(
      "code",
    );
    const skew = Object.assign(new Error('unexpected JWT "exp" (expiration time) claim value'), {
      code: "OAUTH_JWT_TIMESTAMP_CHECK_FAILED",
    });
    expect(classifySignInError(wrap(CallbackRouteError, skew))).toBe("clock");
    expect(classifySignInError(wrap(AdapterError, new Error("SQLITE_BUSY")))).toBe("database");
    expect(classifySignInError(wrap(CallbackRouteError, new TypeError("fetch failed")))).toBe(
      "network",
    );
    expect(classifySignInError(new MissingSecret("Please define a `secret`"))).toBe("secret");
  });

  it("returns null for anything else", () => {
    expect(classifySignInError(wrap(CallbackRouteError, new Error("something odd")))).toBeNull();
    expect(classifySignInError("not an error")).toBeNull();
  });
});

describe("isSignInProblem", () => {
  it("only accepts known problems", () => {
    expect(isSignInProblem("cookie")).toBe(true);
    expect(isSignInProblem("toString")).toBe(false);
    expect(isSignInProblem(["cookie"])).toBe(false);
  });
});

describe("withSignInDiagnosis", () => {
  const redirect = (location: string) =>
    new Response(null, {
      status: 302,
      headers: [
        ["location", location],
        ["set-cookie", "a=1; Path=/"],
        ["set-cookie", "b=2; Path=/"],
      ],
    });

  it("adds the recorded problem to the sign-in error redirect", async () => {
    const response = await withSignInDiagnosis(async () => {
      recordSignInError(new InvalidCheck("pkceCodeVerifier value could not be parsed"));
      return redirect("http://localhost:3000/signin?error=Configuration");
    });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/signin?error=Configuration&reason=cookie",
    );
    expect(response.headers.getSetCookie()).toEqual(["a=1; Path=/", "b=2; Path=/"]);
  });

  it("keeps the first recognised problem", async () => {
    const response = await withSignInDiagnosis(async () => {
      recordSignInError(wrap(CallbackRouteError, responseBodyError("invalid_client")));
      recordSignInError(new InvalidCheck("state"));
      return redirect("/signin?error=Configuration");
    });
    expect(response.headers.get("location")).toBe("/signin?error=Configuration&reason=client");
  });

  it("leaves other responses alone", async () => {
    const ok = await withSignInDiagnosis(async () => redirect("http://localhost:3000/"));
    expect(ok.headers.get("location")).toBe("http://localhost:3000/");

    const unknown = await withSignInDiagnosis(async () => {
      recordSignInError(new Error("something odd"));
      return redirect("http://localhost:3000/signin?error=Configuration");
    });
    expect(unknown.headers.get("location")).toBe(
      "http://localhost:3000/signin?error=Configuration",
    );
  });

  it("ignores errors logged outside a request", () => {
    expect(() => recordSignInError(new InvalidCheck("state"))).not.toThrow();
  });
});
