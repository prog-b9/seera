import { and, count, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { otpRequests } from "@/db/schema";

/** Records one sign-in code request for the per-email rate limit. */
export async function insertOtpRequest(values: {
  email: string;
  ip: string | null;
}): Promise<void> {
  await db.insert(otpRequests).values(values);
}

/**
 * Counts sign-in codes requested for an email since a point in time.
 * Returns the number of matching requests.
 */
export async function countOtpRequestsSince(email: string, since: Date): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(otpRequests)
    .where(and(eq(otpRequests.email, email), gte(otpRequests.createdAt, since)));
  return row?.total ?? 0;
}
