/** The app's public origin: AUTH_URL if set (needed behind proxies), else the request's. */
export function appOrigin(request: Request): string {
  const configured = process.env.AUTH_URL;
  return configured ? new URL(configured).origin : new URL(request.url).origin;
}
