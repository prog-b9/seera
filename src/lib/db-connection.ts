/** Connection settings for the runtime database client (see db/index.ts). */
export type DatabaseConnectionConfig = {
  url: string;
  /** False behind a transaction pooler, which cannot hold prepared statements. */
  prepare: boolean;
};

/**
 * Picks the runtime connection: the pooled URL when one is configured,
 * otherwise the direct DATABASE_URL (the only one on CranL/Docker).
 * Returns the URL and whether prepared statements are safe on it.
 */
export function resolveDatabaseConnection(env: {
  DATABASE_URL: string;
  DATABASE_URL_POOLED?: string;
}): DatabaseConnectionConfig {
  if (env.DATABASE_URL_POOLED) {
    return { url: env.DATABASE_URL_POOLED, prepare: false };
  }
  return { url: env.DATABASE_URL, prepare: true };
}
