/**
 * Builds a placeholder display name from an email's local part, e.g.
 * "sara.ali@x.com" → "Sara Ali". Returns the email itself if nothing is left.
 */
export function deriveDefaultFullName(email: string): string {
  const localPart = email.split("@")[0] ?? email;
  const name = localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  return name || email;
}
