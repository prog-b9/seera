import { type BetterAuthOptions, betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins/email-otp";
import { type AppLocale, routing } from "@/i18n/routing";
import {
  AUTH_COOKIE_PREFIX,
  AUTH_LOCALE_HEADER,
  OTP_EXPIRY_MINUTES,
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  SESSION_MAX_AGE_SECONDS,
  SESSION_UPDATE_AGE_SECONDS,
} from "@/lib/constants/auth";
import { deriveDefaultFullName } from "./default-full-name";

/** Error code Better Auth surfaces when a suspended account tries to sign in. */
export const ACCOUNT_SUSPENDED_CODE = "ACCOUNT_SUSPENDED";

export type SendSignInOtp = (message: {
  email: string;
  otp: string;
  locale: AppLocale;
}) => Promise<void>;

export type CreateAuthOptions = {
  database: BetterAuthOptions["database"];
  secret: string;
  baseURL: string;
  trustedOrigins: string[];
  secureCookies: boolean;
  isAdminEmail: (email: string) => boolean;
  sendSignInOtp: SendSignInOtp;
};

type HookContext = {
  headers?: Headers;
  context: {
    internalAdapter: {
      findUserById: (userId: string) => Promise<Record<string, unknown> | null>;
      updateUser: (userId: string, data: Record<string, unknown>) => Promise<unknown>;
    };
  };
} | null;

function readLocale(headers: Headers | undefined): AppLocale {
  const value = headers?.get(AUTH_LOCALE_HEADER);
  return routing.locales.find((locale) => locale === value) ?? routing.defaultLocale;
}

/**
 * Runs before every new session: refuses suspended accounts, restores the
 * admin role for ADMIN_EMAILS (never revokes it), and stamps the last login.
 */
async function guardSessionCreation(
  userId: string,
  hookContext: HookContext,
  isAdminEmail: (email: string) => boolean,
): Promise<void> {
  // Sessions are only ever created by sign-in endpoints, which always pass a
  // context; without one there is no way to check the account, so fail closed.
  if (!hookContext) throw new APIError("FORBIDDEN");
  const adapter = hookContext.context.internalAdapter;
  const user = await adapter.findUserById(userId);
  if (!user || user.deletedAt) {
    throw new APIError("FORBIDDEN", {
      code: ACCOUNT_SUSPENDED_CODE,
      message: "Account is suspended",
    });
  }

  const promoteToAdmin = typeof user.email === "string" && isAdminEmail(user.email);
  await adapter.updateUser(userId, {
    lastLoginAt: new Date(),
    ...(promoteToAdmin && user.role !== "admin" ? { role: "admin" } : {}),
  });
}

/**
 * Builds the Better Auth instance. A factory so tests can run the real
 * configuration against an in-memory adapter; the app's instance is `getAuth()`.
 *
 * Sign-in is email → 6-digit code only, and any address may register. Every
 * flow runs through Server Actions calling `auth.api`, so no HTTP handler is
 * mounted and Better Auth's IP limiter would never see a request; the
 * per-email request limit lives in the auth service instead.
 */
export function createAuth(options: CreateAuthOptions) {
  return betterAuth({
    appName: "seera",
    baseURL: options.baseURL,
    secret: options.secret,
    trustedOrigins: options.trustedOrigins,
    database: options.database,
    rateLimit: { enabled: false },

    user: {
      // The pre-existing `users` table is Better Auth's user model, so every
      // resume keeps pointing at the same id.
      modelName: "users",
      fields: { name: "fullName" },
      additionalFields: {
        role: { type: ["user", "admin"], required: false, defaultValue: "user", input: false },
        locale: { type: ["ar", "en"], required: false, defaultValue: "ar", input: true },
        lastLoginAt: { type: "date", required: false, input: false },
        deletedAt: { type: "date", required: false, input: false },
      },
    },
    session: {
      modelName: "sessions",
      expiresIn: SESSION_MAX_AGE_SECONDS,
      updateAge: SESSION_UPDATE_AGE_SECONDS,
      // No cookie cache: Better Auth would cache the user it read *before* the
      // session hook granted admin or before a suspension, and proxy.ts would
      // act on that stale role for minutes. Every read is one indexed query.
      cookieCache: { enabled: false },
    },
    account: { modelName: "accounts" },
    verification: { modelName: "verifications" },

    advanced: {
      cookiePrefix: AUTH_COOKIE_PREFIX,
      useSecureCookies: options.secureCookies,
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: options.secureCookies },
      database: { generateId: "uuid" },
    },

    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: {
              ...user,
              name: user.name || deriveDefaultFullName(user.email),
              role: options.isAdminEmail(user.email) ? "admin" : "user",
            },
          }),
        },
      },
      session: {
        create: {
          before: async (session, hookContext) => {
            await guardSessionCreation(session.userId, hookContext, options.isAdminEmail);
          },
        },
      },
    },

    plugins: [
      emailOTP({
        otpLength: OTP_LENGTH,
        expiresIn: OTP_EXPIRY_MINUTES * 60,
        allowedAttempts: OTP_MAX_ATTEMPTS,
        // A leaked verifications table must not hand out live codes.
        storeOTP: "hashed",
        sendVerificationOTP: async ({ email, otp, type }, endpointContext) => {
          if (type !== "sign-in") return;
          const locale = readLocale(endpointContext?.headers);
          await options.sendSignInOtp({ email, otp, locale });
        },
      }),
      // Must stay last: copies Better Auth's Set-Cookie headers onto the
      // Server Action response.
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
