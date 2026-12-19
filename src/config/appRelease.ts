/**
 * Single authoritative application release & save schema version source.
 * Keep save schema version decoupled from marketing/UI app version so
 * safe backward-compatible migrations remain deterministic across releases.
 */
export const APP_VERSION = '1.47.4';
export const APP_RELEASE_CODENAME = 'Desktop Cinematic & Interface Refinement';
export const APP_DISPLAY_NAME = 'DARK SERIES: SIGNAL 1986';

/** Current serialized game save schema version. Increment only on breaking shape changes. */
export const SAVE_SCHEMA_VERSION = 2;
export const MIN_SUPPORTED_SAVE_SCHEMA = 1;

/** Firestore user_saves payload ceiling (stays safely beneath 300 KB rule cap). */
export const CLOUD_PAYLOAD_MAX_BYTES = 290_000;

export const APP_VERSION_LABEL = `v${APP_VERSION}`;
export const APP_RELEASE_LABEL = `v${APP_VERSION} — ${APP_RELEASE_CODENAME}`;
