import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { DATABASE_MAX_CONNECTIONS } from "@/lib/constants/database";
import { resolveDatabaseConnection } from "@/lib/db-connection";
import { env } from "@/lib/env";
import * as schema from "./schema";

type QueryClient = ReturnType<typeof postgres>;

// One client per process: dev hot reloads re-evaluate this module, and each
// fresh `postgres()` would open another pool.
const globalForDb = globalThis as typeof globalThis & { seeraQueryClient?: QueryClient };

function createQueryClient(): QueryClient {
  const connection = resolveDatabaseConnection(env);
  return postgres(connection.url, {
    max: DATABASE_MAX_CONNECTIONS,
    prepare: connection.prepare,
  });
}

const queryClient = globalForDb.seeraQueryClient ?? createQueryClient();
globalForDb.seeraQueryClient = queryClient;

/** Shared Drizzle client. Only repositories in `src/server/repositories` may import this. */
export const db = drizzle(queryClient, { schema });
