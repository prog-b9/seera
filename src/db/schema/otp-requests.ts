import { index, pgTable, text } from "drizzle-orm/pg-core";
import { citext, idColumn, timestamps } from "./columns.helpers";

/**
 * One row per sign-in code requested. Better Auth keeps only the latest code
 * per email, so the per-email request limit counts these rows instead.
 */
export const otpRequests = pgTable(
  "otp_requests",
  {
    id: idColumn(),
    email: citext("email").notNull(),
    ip: text("ip"),
    ...timestamps,
  },
  (table) => [index("otp_requests_email_created_at_idx").on(table.email, table.createdAt)],
);

export type OtpRequest = typeof otpRequests.$inferSelect;
