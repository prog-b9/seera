import { describe, expect, it } from "vitest";
import { resolveAuthBaseUrl, resolveTrustedOrigins } from "@/lib/auth/base-url";
import { deriveDefaultFullName } from "@/lib/auth/default-full-name";
import { toSessionPayload } from "@/lib/auth/session-payload";
import { resolveDatabaseConnection } from "@/lib/db-connection";

const APP_URL = "https://seera.example";

describe("resolveAuthBaseUrl", () => {
  it("prefers BETTER_AUTH_URL, then VERCEL_URL, then NEXT_PUBLIC_APP_URL", () => {
    expect(
      resolveAuthBaseUrl({
        BETTER_AUTH_URL: "https://auth.example",
        VERCEL_URL: "x.vercel.app",
        NEXT_PUBLIC_APP_URL: APP_URL,
      }),
    ).toBe("https://auth.example");
    expect(resolveAuthBaseUrl({ VERCEL_URL: "x.vercel.app", NEXT_PUBLIC_APP_URL: APP_URL })).toBe(
      "https://x.vercel.app",
    );
    expect(resolveAuthBaseUrl({ NEXT_PUBLIC_APP_URL: APP_URL })).toBe(APP_URL);
  });

  it("trusts every origin the app is served from, once each", () => {
    expect(
      resolveTrustedOrigins({
        BETTER_AUTH_URL: APP_URL,
        VERCEL_URL: "x.vercel.app",
        NEXT_PUBLIC_APP_URL: APP_URL,
      }),
    ).toEqual([APP_URL, "https://x.vercel.app"]);
  });
});

describe("resolveDatabaseConnection", () => {
  const direct = "postgres://u:p@db:5432/seera";
  const pooled = "postgres://u:p@pool:6543/seera";

  it("uses the pooled URL without prepared statements when set", () => {
    expect(
      resolveDatabaseConnection({ DATABASE_URL: direct, DATABASE_URL_POOLED: pooled }),
    ).toEqual({
      url: pooled,
      prepare: false,
    });
  });

  it("falls back to DATABASE_URL (CranL/Docker)", () => {
    expect(resolveDatabaseConnection({ DATABASE_URL: direct })).toEqual({
      url: direct,
      prepare: true,
    });
  });
});

describe("toSessionPayload", () => {
  const user = { id: "id-1", email: "a@example.com", role: "admin" };

  it("maps an active user", () => {
    expect(toSessionPayload(user)).toEqual({ sub: "id-1", email: "a@example.com", role: "admin" });
  });

  it("rejects a missing user, a suspended one, and an unknown role", () => {
    expect(toSessionPayload(null)).toBeNull();
    expect(toSessionPayload({ ...user, deletedAt: new Date() })).toBeNull();
    expect(toSessionPayload({ ...user, role: "owner" })).toBeNull();
  });
});

describe("deriveDefaultFullName", () => {
  it("title-cases the email's local part", () => {
    expect(deriveDefaultFullName("sara.ali_k@example.com")).toBe("Sara Ali K");
  });
});
