import createMiddleware from "next-intl/middleware";
import { hasLocale } from "next-intl";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { getAuth } from "@/lib/auth/auth";
import { type SessionPayload, toSessionPayload } from "@/lib/auth/session-payload";

const intlMiddleware = createMiddleware(routing);

const PROTECTED_PREFIXES = ["/dashboard", "/builder"];
const ADMIN_PREFIX = "/admin";

function stripLocale(pathname: string): { locale: string; path: string } {
  const segments = pathname.split("/").filter(Boolean);
  const maybeLocale = segments[0];
  if (hasLocale(routing.locales, maybeLocale)) {
    return { locale: maybeLocale, path: `/${segments.slice(1).join("/")}` };
  }
  return { locale: routing.defaultLocale, path: pathname };
}

/**
 * Reads the session from the database and returns any refreshed session
 * cookies Better Auth wants to set (it slides the expiry once a day).
 */
async function readSession(
  request: NextRequest,
): Promise<{ session: SessionPayload | null; setCookies: string[] }> {
  const { headers, response } = await getAuth().api.getSession({
    headers: request.headers,
    returnHeaders: true,
  });
  return { session: toSessionPayload(response?.user), setCookies: headers.getSetCookie() };
}

function withCookies(response: NextResponse, setCookies: string[]): NextResponse {
  for (const cookie of setCookies) {
    response.headers.append("set-cookie", cookie);
  }
  return response;
}

export default async function proxy(request: NextRequest): Promise<NextResponse> {
  const intlResponse = intlMiddleware(request);
  const { locale, path } = stripLocale(request.nextUrl.pathname);

  const isAdminRoute = path.startsWith(ADMIN_PREFIX);
  const isProtectedRoute =
    isAdminRoute || PROTECTED_PREFIXES.some((prefix) => path.startsWith(prefix));

  if (!isProtectedRoute) {
    return intlResponse;
  }

  const { session, setCookies } = await readSession(request);
  const redirectTo = (path: string) =>
    withCookies(NextResponse.redirect(new URL(`/${locale}${path}`, request.url)), setCookies);

  if (!session) {
    return redirectTo("/login");
  }

  if (isAdminRoute && session.role !== "admin") {
    return redirectTo("/dashboard");
  }

  // Admins work only inside the admin area; the builder and personal dashboard
  // belong to regular users.
  if (!isAdminRoute && session.role === "admin") {
    return redirectTo("/admin");
  }

  return withCookies(intlResponse, setCookies);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|print|opengraph-image|.*\\..*).*)"],
};
