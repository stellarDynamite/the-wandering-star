/** Sorted 0-indexed array from the Binary Search Concept Card. */
export const STAR_FREQUENCIES = [3, 8, 12, 17, 23, 31, 38, 42, 56] as const;

/** Target value to locate in the sorted array. */
export const TARGET_FREQUENCY = 31;

/** Zero-based index of the target value. */
export const TARGET_INDEX = 5;

/** Maximum learner turns permitted per run. */
export const MAX_TURNS = 3;

/** Default maximum hints permitted per run. */
export const MAX_HINTS = 2;

/** Maximum hints permitted after a Turn-1 clarification. */
export const MAX_HINTS_AFTER_CLARIFICATION = 1;

/** Maximum accepted learner input length in characters. */
export const MAX_INPUT_LENGTH = 300;

/** Signed state token time-to-live (30 minutes). */
export const TOKEN_TTL_MS = 30 * 60 * 1000;

/** Bounded backend response cache capacity. */
export const RESPONSE_CACHE_MAX_ENTRIES = 250;

/** Bounded backend response cache entry TTL (10 minutes). */
export const RESPONSE_CACHE_TTL_MS = 10 * 60 * 1000;

/** Per-IP sliding-window rate limit (requests per minute). */
export const RATE_LIMIT_MAX_REQUESTS = 30;
export const RATE_LIMIT_WINDOW_MS = 60 * 1000;
