/**
 * Runtime Postgres connections per process. Serverless functions each hold
 * their own pool, so this stays small to keep the database under its limit.
 */
export const DATABASE_MAX_CONNECTIONS = 3;
