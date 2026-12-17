import { boolean, index, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { citext, deletedAtColumn, idColumn, timestamps } from "./columns.helpers";

export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);
export const userLocaleEnum = pgEnum("user_locale", ["ar", "en"]);

export const users = pgTable(
  "users",
  {
    id: idColumn(),
    email: citext("email").notNull().unique(),
    // Better Auth's `emailVerified`. Every user signs in by an emailed code, so
    // migration 0002 marks all accounts that existed before it as verified.
    emailVerified: boolean("email_verified").notNull().default(false),
    // Better Auth's `name` field is mapped onto this column (see lib/auth/create-auth.ts).
    fullName: text("full_name").notNull(),
    // Better Auth's optional `image` field; unused by the app.
    image: text("image"),
    role: userRoleEnum("role").notNull().default("user"),
    locale: userLocaleEnum("locale").notNull().default("ar"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    ...timestamps,
    deletedAt: deletedAtColumn,
  },
  (table) => [index("users_role_idx").on(table.role)],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
