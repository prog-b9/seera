import { afterEach, describe, expect, it, vi } from "vitest";
import { OTP_EXPIRY_MINUTES, OTP_MAX_ATTEMPTS } from "@/lib/constants/auth";
import { ADMIN_EMAIL, createTestAuth, errorCodeOf, wrongCodeFor } from "./support/test-auth";

const LEGACY_ID = "5f0c7a52-8a43-4c0e-9d0a-7f3f5b1c2d11";

afterEach(() => {
  vi.useRealTimers();
});

describe("new users", () => {
  it("lets any email register, with a uuid, a derived name, and the user role", async () => {
    const { signIn } = createTestAuth();
    const user = await signIn("sara.ali@example.com", "en");

    expect(user?.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(user?.fullName).toBe("Sara Ali");
    expect(user?.role).toBe("user");
    expect(user?.locale).toBe("en");
    expect(user?.emailVerified).toBe(true);
    expect(user?.lastLoginAt).toBeInstanceOf(Date);
  });

  it("emails the code in the locale the request carried", async () => {
    const { requestCode, sent } = createTestAuth();
    await requestCode("someone@example.com", "en");
    expect(sent.at(-1)?.locale).toBe("en");
    expect(sent.at(-1)?.otp).toMatch(/^\d{6}$/);
  });

  it("makes a new ADMIN_EMAILS account an admin", async () => {
    const { signIn } = createTestAuth();
    expect((await signIn(ADMIN_EMAIL))?.role).toBe("admin");
  });
});

describe("existing users", () => {
  it("signs a migrated user in on the same id, without creating a new row", async () => {
    const { signIn, insertLegacyUser, tables } = createTestAuth();
    insertLegacyUser({ id: LEGACY_ID, email: "old@example.com" });

    const user = await signIn("old@example.com");

    expect(user?.id).toBe(LEGACY_ID);
    expect(tables.users).toHaveLength(1);
    expect(tables.sessions.at(-1)?.userId).toBe(LEGACY_ID);
  });

  it("promotes an existing account listed in ADMIN_EMAILS", async () => {
    const { signIn, insertLegacyUser } = createTestAuth();
    insertLegacyUser({ id: LEGACY_ID, email: ADMIN_EMAIL, role: "user" });
    expect((await signIn(ADMIN_EMAIL))?.role).toBe("admin");
  });

  it("keeps the admin role after the email leaves ADMIN_EMAILS", async () => {
    const { signIn, insertLegacyUser } = createTestAuth({ adminEmails: [] });
    insertLegacyUser({ id: LEGACY_ID, email: "former-admin@example.com", role: "admin" });
    expect((await signIn("former-admin@example.com"))?.role).toBe("admin");
  });

  it("refuses a suspended account and creates no session", async () => {
    const { auth, requestCode, insertLegacyUser, tables } = createTestAuth();
    insertLegacyUser({ id: LEGACY_ID, email: "gone@example.com", deletedAt: new Date() });

    const otp = await requestCode("gone@example.com");
    const code = await errorCodeOf(
      auth.api.signInEmailOTP({ body: { email: "gone@example.com", otp } }),
    );

    expect(code).toBe("ACCOUNT_SUSPENDED");
    expect(tables.sessions).toHaveLength(0);
  });
});

describe("sign-in codes", () => {
  const email = "code@example.com";

  it("rejects a wrong code", async () => {
    const { auth, requestCode } = createTestAuth();
    const otp = await requestCode(email);
    const code = await errorCodeOf(
      auth.api.signInEmailOTP({ body: { email, otp: wrongCodeFor(otp) } }),
    );
    expect(code).toBe("INVALID_OTP");
  });

  it("rejects a code that was already used", async () => {
    const { auth, requestCode } = createTestAuth();
    const otp = await requestCode(email);
    await auth.api.signInEmailOTP({ body: { email, otp } });
    expect(await errorCodeOf(auth.api.signInEmailOTP({ body: { email, otp } }))).toBe(
      "INVALID_OTP",
    );
  });

  it("rejects an expired code", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { auth, requestCode } = createTestAuth();
    const otp = await requestCode(email);
    vi.setSystemTime(Date.now() + (OTP_EXPIRY_MINUTES * 60 + 1) * 1000);
    expect(await errorCodeOf(auth.api.signInEmailOTP({ body: { email, otp } }))).toBe(
      "OTP_EXPIRED",
    );
  });

  it(`locks the code after ${OTP_MAX_ATTEMPTS} wrong attempts, even for the right code`, async () => {
    const { auth, requestCode } = createTestAuth();
    const otp = await requestCode(email);
    for (let attempt = 0; attempt < OTP_MAX_ATTEMPTS; attempt += 1) {
      await errorCodeOf(auth.api.signInEmailOTP({ body: { email, otp: wrongCodeFor(otp) } }));
    }
    expect(await errorCodeOf(auth.api.signInEmailOTP({ body: { email, otp } }))).toBe(
      "TOO_MANY_ATTEMPTS",
    );
  });

  it("stores codes hashed, never in plain text", async () => {
    const { requestCode, tables } = createTestAuth();
    const otp = await requestCode(email);
    const stored = String(tables.verifications.at(-1)?.value);
    expect(stored).not.toContain(otp);
  });
});

describe("session reads", () => {
  it("reports a role granted at sign-in on the very next session read", async () => {
    const { auth, requestCode, insertLegacyUser } = createTestAuth();
    insertLegacyUser({ id: LEGACY_ID, email: ADMIN_EMAIL, role: "user" });

    const otp = await requestCode(ADMIN_EMAIL);
    const { headers } = await auth.api.signInEmailOTP({
      body: { email: ADMIN_EMAIL, otp },
      returnHeaders: true,
    });
    const cookie = headers
      .getSetCookie()
      .map((entry) => entry.split(";")[0])
      .join("; ");
    const session = await auth.api.getSession({ headers: new Headers({ cookie }) });

    expect(session?.user.role).toBe("admin");
  });
});
