export const AUTH_COOKIE_NAME = "seera_session";

export const OTP_LENGTH = 6;
export const OTP_EXPIRY_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_REQUEST_LIMIT = 3;
export const OTP_REQUEST_WINDOW_MINUTES = 10;

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/** Short-lived token letting Puppeteer load /print without a session cookie. */
export const EXPORT_TOKEN_TTL_SECONDS = 120;
/**
 * Request header carrying the export token from Puppeteer to `/print`. A header,
 * not a query param: a URL ends up in the PDF's Title metadata and in access logs.
 */
export const EXPORT_TOKEN_HEADER = "x-seera-export-token";

/** How long a signed PDF download URL stays valid, per PROJECT-BRIEF §6.3. */
export const SIGNED_PDF_URL_TTL_SECONDS = 15 * 60;

/** PDF export rate limit — Puppeteer runs are expensive, per CLAUDE.md §1.6. */
export const PDF_EXPORT_RATE_LIMIT = 5;
export const PDF_EXPORT_RATE_WINDOW_MINUTES = 10;

/** Better Auth cookie prefix: cookies are named `seera.session_token` etc. */
export const AUTH_COOKIE_PREFIX = "seera";
/** Slide a session's expiry forward at most once a day of activity. */
export const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24;
/** Internal header carrying the UI locale into Better Auth's OTP mail callback. */
export const AUTH_LOCALE_HEADER = "x-seera-locale";
