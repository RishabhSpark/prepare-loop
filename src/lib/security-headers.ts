/**
 * Response headers for every route (see next.config.ts). Plain relative-import module so
 * the Next config can load it.
 *
 * The CSP allows inline scripts and styles because Next.js and next-themes inject them and
 * a nonce-based policy would force every page to render dynamically. Everything else is
 * locked to our own origin, which still blocks injected third-party scripts, framing and
 * data exfiltration to other hosts.
 */
export function securityHeaders(production: boolean): { key: string; value: string }[] {
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  return [
    // The dev server needs eval and websockets for hot reload, so the CSP is production only.
    ...(production ? [{ key: "Content-Security-Policy", value: csp }] : []),
    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
    },
  ];
}
