import {
  RESPONSE_CACHE_MAX_ENTRIES,
  RESPONSE_CACHE_TTL_MS,
  STAR_FREQUENCIES,
  TARGET_FREQUENCY,
  TARGET_INDEX,
} from '../shared/constants.js';
import type { EngineSource, StructuredTutorOutput } from '../shared/types.js';
import { computeHintTransition, computeTransition, createInitialSession, type TransitionPlan } from './stateMachine.js';

export interface CachedTurnPayload {
  plan: TransitionPlan;
  structured: StructuredTutorOutput;
  engine: EngineSource;
  detectedMisconception: string;
}

/** Bounded FIFO/TTL cache (max 250 entries, 10-minute TTL). */
export class BoundedTtlCache<V> {
  private readonly store = new Map<string, { value: V; expiresAt: number }>();

  constructor(
    private readonly maxEntries = RESPONSE_CACHE_MAX_ENTRIES,
    private readonly ttlMs = RESPONSE_CACHE_TTL_MS
  ) {}

  get(key: string, nowMs = Date.now()): V | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (nowMs > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key: string, value: V, nowMs = Date.now(), customTtlMs?: number): void {
    if (this.store.has(key)) this.store.delete(key);
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) this.store.delete(oldestKey);
    }
    this.store.set(key, { value, expiresAt: nowMs + (customTtlMs ?? this.ttlMs) });
  }

  get size(): number {
    return this.store.size;
  }
}

/** Builds deterministic cache key from session telemetry, selected star, and normalized input. */
export function buildTutorCacheKey(params: {
  turnCount: number;
  low: number;
  high: number;
  hintsUsed: number;
  selectedIndex: number | null;
  action: 'SUBMIT' | 'SHOW_SOLUTION' | 'HINT';
  normalizedText: string;
}): string {
  const { turnCount, low, high, hintsUsed, selectedIndex, action, normalizedText } = params;
  const idxPart = selectedIndex !== null ? String(selectedIndex) : 'none';
  const textPart = action === 'SUBMIT' ? normalizedText : `${action.toLowerCase()}:${normalizedText}`;
  return `${turnCount}:${low}:${high}:${hintsUsed}:${idxPart}:${textPart}`;
}

function buildHintNudge(low: number, high: number, hintNum: number): string {
  const exactMid = Math.floor((low + high) / 2);
  const midVal = STAR_FREQUENCIES[exactMid];
  if (low === TARGET_INDEX && high === TARGET_INDEX) {
    return `Both bounds converge on one remaining star! Compare its frequency to ${TARGET_FREQUENCY} to awaken the target star.`;
  }
  if (hintNum === 1) {
    return `Compute the midpoint of active bounds [${low}..${high}]: floor((${low} + ${high}) / 2) = ${exactMid} (frequency ${midVal}). Compare ${TARGET_FREQUENCY} with ${midVal} to eliminate half the stars.`;
  }
  return `From bounds low = ${low}, high = ${high}, check exact midpoint floor((${low} + ${high}) / 2) = ${exactMid} (value ${midVal}). Update low = mid + 1 if ${TARGET_FREQUENCY} > ${midVal}, or high = mid - 1 if ${TARGET_FREQUENCY} < ${midVal}.`;
}

function buildStarClickNudge(low: number, high: number, idx: number): {
  classification: 'PARTIAL' | 'INCORRECT';
  gap: string;
  message: string;
} {
  const exactMid = Math.floor((low + high) / 2);
  const val = STAR_FREQUENCIES[idx];
  if (idx === 4 && low === 0 && high === 8) {
    return {
      classification: 'PARTIAL',
      gap: 'Stopped after selecting Star[4]=23 before updating low',
      message: `Spot-on first midpoint! At [0..8], mid = 4 gives arr[4] = 23. Since ${TARGET_FREQUENCY} > 23, which way do you move low to freeze the left half?`,
    };
  }
  if (idx === 6 && low === 5 && high === 8) {
    return {
      classification: 'PARTIAL',
      gap: 'Stopped after selecting Star[6]=38 before updating high',
      message: `Great midpoint check on [5..8]! mid = 6 gives arr[6] = 38. Since ${TARGET_FREQUENCY} < 38, how must you update high to freeze the right half?`,
    };
  }
  if (idx === TARGET_INDEX) {
    return {
      classification: 'PARTIAL',
      gap: 'Selected Star 31 before writing the halving trace',
      message: `Star ${TARGET_FREQUENCY} glows brightly, yet Binary Search verifies its path first! Check floor((${low} + ${high}) / 2) = ${exactMid} and explain each bound update.`,
    };
  }
  const sideHint = TARGET_FREQUENCY > val ? `31 > ${val} moves left half out` : `31 < ${val} moves right half out`;
  return {
    classification: 'INCORRECT',
    gap: `Selected off-center Star[${idx}]=${val} instead of midpoint ${exactMid}`,
    message: `Star[${idx}] (${val}) is not the exact midpoint for [${low}..${high}] (floor((${low} + ${high}) / 2) = ${exactMid}). Note ${sideHint}, then inspect the exact midpoint star next.`,
  };
}

/**
 * Pre-seeds standard hints and button-only star clicks (Turns 1-2 only).
 * Custom free-text inputs and Turn 3 Understanding Summaries always route to Gemini first.
 */
export function createPreseededTutorCache(): BoundedTtlCache<CachedTurnPayload> {
  const cache = new BoundedTtlCache<CachedTurnPayload>();
  const seedRanges: readonly [number, number][] = [
    [0, 8], [5, 8], [5, 5], [0, 3], [0, 4], [5, 7],
  ];

  // Seed standard hints (hintCount 0 & 1, turns 0 & 1)
  for (const turnCount of [0, 1]) {
    for (const hintCount of [0, 1]) {
      const state = { ...createInitialSession('seed'), turnCount, hintCount };
      const plan = computeHintTransition(state);
      for (const [low, high] of seedRanges) {
        if (low <= TARGET_INDEX && high >= TARGET_INDEX && plan.allowedAction !== 'REDIRECT_INVALID') {
          const msg = buildHintNudge(low, high, plan.nextHintCount);
          const payload: CachedTurnPayload = {
            plan,
            detectedMisconception:
              plan.nextHintCount === 1
                ? 'Requested Socratic Hint 1 before tracing the first midpoint.'
                : 'Requested Socratic Hint 2 for the next bound update and midpoint.',
            engine: 'deterministic-fallback',
            structured: {
              classification: plan.effectiveClassification,
              detected_misconception:
                plan.nextHintCount === 1
                  ? 'Requested Socratic Hint 1 before tracing the first midpoint.'
                  : 'Requested Socratic Hint 2 for the next bound update and midpoint.',
              tutor_message: msg,
              next_step_recommendation: '',
            },
          };
          for (const text of ['', 'i need a hint']) {
            const key = buildTutorCacheKey({
              turnCount,
              low,
              high,
              hintsUsed: hintCount,
              selectedIndex: null,
              action: 'HINT',
              normalizedText: text,
            });
            cache.set(key, payload);
          }
        }
      }
    }
  }

  // Seed button-only star clicks (selectedIndex with empty text) on Turn 0 & Turn 1
  for (const [low, high] of [[0, 8], [5, 8]] as const) {
    for (let idx = low; idx <= high; idx++) {
      const nudge = buildStarClickNudge(low, high, idx);
      for (const turnCount of [0, 1]) {
        for (const hintCount of [0, 1]) {
          const state = { ...createInitialSession('seed'), turnCount, hintCount };
          const plan = computeTransition(state, nudge.classification);
          const key = buildTutorCacheKey({
            turnCount,
            low,
            high,
            hintsUsed: hintCount,
            selectedIndex: idx,
            action: 'SUBMIT',
            normalizedText: '',
          });
          cache.set(key, {
            plan,
            detectedMisconception: nudge.gap,
            engine: 'deterministic-fallback',
            structured: {
              classification: plan.effectiveClassification,
              detected_misconception: nudge.gap,
              tutor_message: nudge.message,
              next_step_recommendation: '',
            },
          });
        }
      }
    }
  }

  return cache;
}
