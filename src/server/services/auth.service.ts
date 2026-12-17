import "server-only";
import { isAPIError } from "better-auth/api";
import type { AppLocale } from "@/i18n/routing";
import { getAuth } from "@/lib/auth/auth";
import { ACCOUNT_SUSPENDED_CODE } from "@/lib/auth/create-auth";
import type { SessionRole } from "@/lib/auth/session-payload";
import {
  AUTH_LOCALE_HEADER,
  OTP_EXPIRY_MINUTES,
  OTP_REQUEST_LIMIT,
  OTP_REQUEST_WINDOW_MINUTES,
} from "@/lib/constants/auth";
import { AppError, err, MailDeliveryError, ok, type Result } from "@/lib/errors";
import { logger } from "@/lib/logger";
import {
  countOtpRequestsSince,
  insertOtpRequest,
} from "@/server/repositories/otp-requests.repository";
import {
  findUserByEmail,
  findUserByEmailIncludingSuspended,
} from "@/server/repositories/users.repository";

/** Better Auth's email-OTP error codes, mapped onto the app's existing ones. */
const SIGN_IN_ERROR_CODES: Record<string, string> = {
  OTP_EXPIRED: "OTP_EXPIRED",
  INVALID_OTP: "OTP_INVALID_CODE",
  TOO_MANY_ATTEMPTS: "OTP_MAX_ATTEMPTS",
  [ACCOUNT_SUSPENDED_CODE]: "ACCOUNT_SUSPENDED",
};

function suspendedError(): AppError {
  return new AppError("Account is suspended", "ACCOUNT_SUSPENDED");
}

async function isSuspended(email: string): Promise<boolean> {
  const existing = await findUserByEmailIncludingSuspended(email);
  return Boolean(existing?.deletedAt);
}

/** Copies the request headers and tags them with the UI locale for the OTP mail. */
function withLocale(requestHeaders: Headers, locale: AppLocale): Headers {
  const tagged = new Headers(requestHeaders);
  tagged.set(AUTH_LOCALE_HEADER, locale);
  return tagged;
}

/**
 * Enforces the per-email request limit, then has Better Auth issue a fresh
 * sign-in code and email it. Returns the code's validity window on success.
 */
export async function requestOtp(
  email: string,
  ip: string | null,
  locale: AppLocale,
  requestHeaders: Headers,
): Promise<Result<{ expiresInMinutes: number }, AppError>> {
  if (await isSuspended(email)) {
    return err(suspendedError());
  }

  const windowStart = new Date(Date.now() - OTP_REQUEST_WINDOW_MINUTES * 60_000);
  if ((await countOtpRequestsSince(email, windowStart)) >= OTP_REQUEST_LIMIT) {
    return err(new AppError("Too many OTP requests for this email", "RATE_LIMITED"));
  }
  await insertOtpRequest({ email, ip });

  try {
    await getAuth().api.sendVerificationOTP({
      body: { email, type: "sign-in" },
      headers: withLocale(requestHeaders, locale),
    });
  } catch (error) {
    // The provider's message only — never the address or the code.
    logger.error("otp-email-failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return err(new MailDeliveryError());
  }

  return ok({ expiresInMinutes: OTP_EXPIRY_MINUTES });
}

function toSignInError(error: unknown): AppError {
  const betterAuthCode = isAPIError(error) ? error.body?.code : undefined;
  const appCode = betterAuthCode ? SIGN_IN_ERROR_CODES[betterAuthCode] : undefined;
  if (!appCode) {
    logger.error("otp-sign-in-failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return new AppError("Sign-in failed", "SIGN_IN_FAILED");
  }
  return new AppError(`Sign-in refused: ${appCode}`, appCode);
}

/**
 * Exchanges a sign-in code for a Better Auth session (creating the account on
 * first sign-in). The session cookie is written by Better Auth's `nextCookies`.
 * Returns the signed-in user's role.
 */
export async function verifyOtpAndLogin(
  email: string,
  code: string,
  locale: AppLocale,
  requestHeaders: Headers,
): Promise<Result<{ role: SessionRole }, AppError>> {
  if (await isSuspended(email)) {
    return err(suspendedError());
  }

  try {
    await getAuth().api.signInEmailOTP({
      body: { email, otp: code, locale },
      headers: requestHeaders,
    });
  } catch (error) {
    return err(toSignInError(error));
  }

  // Read back after sign-in: the session hook may have just granted admin.
  const user = await findUserByEmail(email);
  if (!user) {
    return err(suspendedError());
  }
  return ok({ role: user.role });
}

/** Ends the current Better Auth session, if there is one. */
export async function logout(requestHeaders: Headers): Promise<void> {
  try {
    await getAuth().api.signOut({ headers: requestHeaders });
  } catch (error) {
    // Already signed out, or the session row is gone — either way, done.
    logger.info("sign-out-without-session", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
