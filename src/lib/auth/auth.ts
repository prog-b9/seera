import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { env } from "@/lib/env";
import { isConfiguredAdminEmail } from "./admin-emails";
import { resolveAuthBaseUrl, resolveTrustedOrigins } from "./base-url";
import { type Auth, createAuth } from "./create-auth";
import { sendOtpEmail } from "./mailer";

let instance: Auth | undefined;

/**
 * Returns the app's Better Auth instance, built once per process on first use.
 * Server Actions, `session.ts` and `proxy.ts` all go through it.
 */
export function getAuth(): Auth {
  instance ??= createAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        users: schema.users,
        sessions: schema.sessions,
        accounts: schema.accounts,
        verifications: schema.verifications,
      },
    }),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: resolveAuthBaseUrl(env),
    trustedOrigins: resolveTrustedOrigins(env),
    secureCookies: env.NODE_ENV === "production",
    isAdminEmail: isConfiguredAdminEmail,
    sendSignInOtp: ({ email, otp, locale }) => sendOtpEmail({ to: email, code: otp, locale }),
  });
  return instance;
}
