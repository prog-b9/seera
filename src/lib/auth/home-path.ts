import type { SessionPayload } from "./session-payload";

/** Where a signed-in user's own space lives: admins work only inside `/admin`. */
export function homePathForRole(role: SessionPayload["role"]): "/admin" | "/dashboard" {
  return role === "admin" ? "/admin" : "/dashboard";
}
