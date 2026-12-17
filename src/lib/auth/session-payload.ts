export type SessionRole = "user" | "admin";

/** The signed-in user as the rest of the app sees it. */
export type SessionPayload = {
  sub: string;
  email: string;
  role: SessionRole;
};

type SessionUserLike = {
  id: string;
  email: string;
  role?: unknown;
  deletedAt?: unknown;
};

function isSessionRole(value: unknown): value is SessionRole {
  return value === "user" || value === "admin";
}

/**
 * Maps a Better Auth session user onto the app's session shape.
 * Returns null for a suspended account or an unknown role.
 */
export function toSessionPayload(user: SessionUserLike | null | undefined): SessionPayload | null {
  if (!user || user.deletedAt || !isSessionRole(user.role)) {
    return null;
  }
  return { sub: user.id, email: user.email, role: user.role };
}
