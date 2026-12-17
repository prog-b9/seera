import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sessions } from "@/db/schema";

/** Deletes every Better Auth session a user holds, signing them out everywhere. */
export async function deleteSessionsForUser(userId: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}
