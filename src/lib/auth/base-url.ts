/**
 * Resolves the origin Better Auth runs on: BETTER_AUTH_URL, then the Vercel
 * deployment host, then NEXT_PUBLIC_APP_URL. Returns an absolute URL.
 */
export function resolveAuthBaseUrl(env: {
  BETTER_AUTH_URL?: string;
  VERCEL_URL?: string;
  NEXT_PUBLIC_APP_URL: string;
}): string {
  if (env.BETTER_AUTH_URL) return env.BETTER_AUTH_URL;
  if (env.VERCEL_URL) return `https://${env.VERCEL_URL}`;
  return env.NEXT_PUBLIC_APP_URL;
}

/** Lists every origin the app is served from, for Better Auth's origin checks. */
export function resolveTrustedOrigins(env: {
  BETTER_AUTH_URL?: string;
  VERCEL_URL?: string;
  NEXT_PUBLIC_APP_URL: string;
}): string[] {
  const origins = [
    env.BETTER_AUTH_URL,
    env.VERCEL_URL ? `https://${env.VERCEL_URL}` : undefined,
    env.NEXT_PUBLIC_APP_URL,
  ];
  return [...new Set(origins.filter((origin): origin is string => Boolean(origin)))];
}
