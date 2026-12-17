import "server-only";
import { headers } from "next/headers";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { getAuth } from "./auth";
import { type SessionPayload, toSessionPayload } from "./session-payload";

/**
 * Reads the Better Auth session from the database, so a suspension or role
 * change applies on the very next request.
 * Returns null if there is no session or the account is suspended.
 */
export async function getSession(): Promise<SessionPayload | null> {
  const result = await getAuth().api.getSession({ headers: await headers() });
  return toSessionPayload(result?.user);
}

/** Returns the current session, throwing UnauthorizedError if there is none. */
export async function requireAuth(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new UnauthorizedError();
  }
  return session;
}

/** Returns the current session, throwing ForbiddenError if the user isn't an admin. */
export async function requireAdmin(): Promise<SessionPayload> {
  const session = await requireAuth();
  if (session.role !== "admin") {
    throw new ForbiddenError();
  }
  return session;
}
