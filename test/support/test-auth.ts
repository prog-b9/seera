import { memoryAdapter } from "better-auth/adapters/memory";
import type { AppLocale } from "@/i18n/routing";
import { createAuth } from "@/lib/auth/create-auth";
import { AUTH_LOCALE_HEADER } from "@/lib/constants/auth";

export const ADMIN_EMAIL = "admin@example.com";

type MemoryRow = Record<string, unknown>;

/**
 * The app's real Better Auth configuration over an in-memory database. Codes
 * that would have been emailed are captured in `sent` instead.
 */
export function createTestAuth(options: { adminEmails?: string[] } = {}) {
  const adminEmails = new Set(options.adminEmails ?? [ADMIN_EMAIL]);
  const sent: { email: string; otp: string; locale: AppLocale }[] = [];
  const tables: Record<string, MemoryRow[]> = {
    users: [],
    sessions: [],
    accounts: [],
    verifications: [],
  };

  const auth = createAuth({
    database: memoryAdapter(tables),
    secret: "test-better-auth-secret-at-least-32-characters",
    baseURL: "http://localhost:3000",
    trustedOrigins: ["http://localhost:3000"],
    secureCookies: false,
    isAdminEmail: (email) => adminEmails.has(email.toLowerCase()),
    sendSignInOtp: async (message) => {
      sent.push(message);
    },
  });

  /** Asks for a sign-in code and returns the one that was "emailed". */
  async function requestCode(email: string, locale: AppLocale = "ar"): Promise<string> {
    const headers = new Headers({ [AUTH_LOCALE_HEADER]: locale });
    await auth.api.sendVerificationOTP({ body: { email, type: "sign-in" }, headers });
    const last = sent.at(-1);
    if (!last || last.email !== email) throw new Error(`no code was sent to ${email}`);
    return last.otp;
  }

  /** Requests a code and signs in with it; returns the signed-in user row. */
  async function signIn(email: string, locale: AppLocale = "ar") {
    const otp = await requestCode(email, locale);
    await auth.api.signInEmailOTP({ body: { email, otp, locale } });
    return findUser(email);
  }

  function findUser(email: string): MemoryRow | undefined {
    return tables.users.find((row) => row.email === email);
  }

  /** Inserts a user the way the pre-Better-Auth system (and migration 0002) left it. */
  function insertLegacyUser(row: { id: string; email: string; role?: string; deletedAt?: Date }) {
    const now = new Date();
    tables.users.push({
      fullName: "Legacy User",
      role: "user",
      locale: "ar",
      emailVerified: true,
      image: null,
      lastLoginAt: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      ...row,
    });
  }

  return { auth, sent, tables, requestCode, signIn, findUser, insertLegacyUser };
}

/** Never matches `code`: real codes are six digits and this one differs. */
export function wrongCodeFor(code: string): string {
  return code === "000000" ? "111111" : "000000";
}

/** The Better Auth error code an API call rejected with, or "resolved". */
export async function errorCodeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "resolved";
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "body" in error &&
      error.body &&
      typeof error.body === "object" &&
      "code" in error.body
    ) {
      return String(error.body.code);
    }
    return error instanceof Error ? error.message : "unknown";
  }
}
