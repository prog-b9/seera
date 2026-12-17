import { z } from "zod";
import { MAIL_PROVIDERS } from "@/lib/constants/mail";

/**
 * Validates required environment variables at boot. Mail settings are
 * checked per provider: SMTP needs a host/port, SNDR needs an API key.
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    NEXT_PUBLIC_APP_URL: z.string().url(),
    // Direct connection: migrations and drizzle-kit always use this one.
    DATABASE_URL: z.string().url(),
    // Optional pooled connection (e.g. Prisma Postgres on Vercel) used at runtime when set.
    DATABASE_URL_POOLED: z.string().url().optional(),
    // Signs the short-lived PDF export token only (lib/auth/export-token.ts).
    JWT_SECRET: z.string().min(32, { message: "JWT_SECRET must be at least 32 characters" }),
    // Signs Better Auth's session cookies.
    BETTER_AUTH_SECRET: z
      .string()
      .min(32, { message: "BETTER_AUTH_SECRET must be at least 32 characters" }),
    // Public origin Better Auth runs on; falls back to VERCEL_URL, then NEXT_PUBLIC_APP_URL.
    BETTER_AUTH_URL: z.string().url().optional(),
    // Set by Vercel on every deployment: a bare host, no scheme.
    VERCEL_URL: z.string().optional(),
    MAIL_PROVIDER: z.enum(MAIL_PROVIDERS).default("smtp"),
    MAIL_FROM: z.string().min(1),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SNDR_API_KEY: z.string().optional(),
    // Comma-separated emails that always hold the admin role (see lib/auth/admin-emails.ts).
    ADMIN_EMAILS: z.string().optional(),
    // Port the server listens on; Puppeteer reaches /print over loopback on it.
    PORT: z.coerce.number().int().positive().default(3000),
    // Optional override for where Puppeteer loads /print from (see lib/pdf/generate-resume-pdf.ts).
    PDF_RENDER_ORIGIN: z.string().url().optional(),
  })
  .superRefine((value, ctx) => {
    const missing =
      value.MAIL_PROVIDER === "smtp"
        ? (["SMTP_HOST", "SMTP_PORT"] as const).filter((key) => !value[key])
        : (["SNDR_API_KEY"] as const).filter((key) => !value[key]);
    for (const key of missing) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [key],
        message: `${key} is required when MAIL_PROVIDER=${value.MAIL_PROVIDER}`,
      });
    }
  });

export const env = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  DATABASE_URL: process.env.DATABASE_URL,
  DATABASE_URL_POOLED: process.env.DATABASE_URL_POOLED || undefined,
  JWT_SECRET: process.env.JWT_SECRET,
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL || undefined,
  VERCEL_URL: process.env.VERCEL_URL || undefined,
  MAIL_PROVIDER: process.env.MAIL_PROVIDER || undefined,
  MAIL_FROM: process.env.MAIL_FROM,
  SMTP_HOST: process.env.SMTP_HOST || undefined,
  SMTP_PORT: process.env.SMTP_PORT || undefined,
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASS: process.env.SMTP_PASS,
  SNDR_API_KEY: process.env.SNDR_API_KEY || undefined,
  ADMIN_EMAILS: process.env.ADMIN_EMAILS,
  PORT: process.env.PORT || undefined,
  PDF_RENDER_ORIGIN: process.env.PDF_RENDER_ORIGIN || undefined,
});
