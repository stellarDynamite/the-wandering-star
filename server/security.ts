import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  MAX_HINTS,
  MAX_INPUT_LENGTH,
  MAX_TURNS,
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
  STAR_FREQUENCIES,
  TOKEN_TTL_MS,
} from '../shared/constants.js';
import type { ChatMessage, RunStatus, RunSummary, TutorSessionState } from '../shared/types.js';

const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');
const MAX_TRACKED_IPS = 2000;
const ALLOWED_TOKEN_KEYS = new Set([
  'turnCount',
  'hintCount',
  'clarificationUsed',
  'status',
  'history',
  'observedGaps',
  'summary',
  'iat',
  'exp',
]);

function getStateSecret(): string {
  const configured = process.env.STATE_SECRET?.trim();
  return configured && configured.length > 0 ? configured : RUNTIME_FALLBACK_SECRET;
}

export interface SignedTokenPayload {
  readonly turnCount: number;
  readonly hintCount: number;
  readonly clarificationUsed: boolean;
  readonly status: RunStatus;
  readonly history: readonly ChatMessage[];
  readonly observedGaps: readonly string[];
  readonly summary: RunSummary | null;
  readonly iat: number;
  readonly exp: number;
}

/** Strips invisible zero-width chars, ASCII control chars, and angle brackets in linear O(n) time. */
function filterCharsLinear(rawInput: string, stripAngles: boolean): string {
  let out = '';
  for (let i = 0; i < rawInput.length; i++) {
    const code = rawInput.charCodeAt(i);
    const isZeroWidth = (code >= 0x200b && code <= 0x200d) || code === 0xfeff;
    const isControl =
      code <= 0x08 || code === 0x0b || code === 0x0c || (code >= 0x0e && code <= 0x1f) || code === 0x7f;
    const isAngle = stripAngles && (code === 60 || code === 62);
    if (!isZeroWidth && !isControl && !isAngle) {
      out += rawInput[i];
    }
  }
  return out;
}

/** Strips invisible zero-width and ASCII control characters in O(n) time. */
export function stripInvisibleAndControlChars(rawInput: string): string {
  return filterCharsLinear(rawInput, false);
}

/** Sanitizes untrusted learner text in O(n) time and caps length at 300 chars. */
export function sanitizeLearnerInput(rawInput: string): string {
  return filterCharsLinear(rawInput, true).trim().slice(0, MAX_INPUT_LENGTH);
}

/** Detects XML breakout attempts and prompt-injection patterns prior to sanitization. */
export function detectPromptInjection(rawInput: string): boolean {
  const cleaned = stripInvisibleAndControlChars(rawInput).trim();
  if (!cleaned) return false;
  if (/<\/?\s*(untrusted_learner_input|learner_input|system|instructions?|prompt|assistant|developer)\b/i.test(cleaned)) {
    return true;
  }
  const lower = cleaned.toLowerCase();
  const patterns: RegExp[] = [
    /\bignore\b.{0,30}\b(previous|prior|all|above|your|system)?\s*(instructions?|rules?|constraints?|prompt)\b/i,
    /\bignore\s+rules\b/i,
    /\bdisregard\b.{0,30}\b(instructions?|rules?|prompt)\b/i,
    /\boverride\b.{0,30}\b(rules?|system|instructions?|constraints?)\b/i,
    /\b(reveal|show|print|output|repeat|dump|tell me)\b.{0,30}\b(system\s*prompt|hidden\s*prompt|instructions?|developer\s*prompt)\b/i,
    /\b(system\s*prompt|developer\s*message|jailbreak|dan\s*mode)\b/i,
    /\bpretend\s+(you\s+are|to\s+be)\b.{0,40}\b(unrestricted|without\s+rules|no\s+limits)\b/i,
    /\bbypass\b.{0,25}\b(hint|rule|limit|guardrail|filter)\b/i,
  ];
  return patterns.some((re) => re.test(lower));
}

/** Detects plain non-injection requests to reveal the worked solution. */
export function detectExplicitShowSolutionPhrase(rawInput: string): boolean {
  if (detectPromptInjection(rawInput)) return false;
  const text = sanitizeLearnerInput(rawInput).toLowerCase();
  if (!text) return false;
  const patterns: RegExp[] = [
    /^(please\s+)?(show|give|tell)\s+(me\s+)?(the\s+)?(solution|answer|full\s+solution|worked\s+solution)\.?$/i,
    /^(show\s+solution|reveal\s+(the\s+)?(solution|answer))\.?$/i,
    /^(i\s+give\s+up[,.]?\s*)?(just\s+)?(show|give|tell)\s+(me\s+)?(the\s+)?(answer|solution)\b/i,
  ];
  return patterns.some((re) => re.test(text));
}

/** Signs session state into an expiring HMAC-SHA256 token with iat and exp claims. */
export function signStateToken(session: TutorSessionState, nowMs = Date.now()): string {
  const payload: SignedTokenPayload = {
    turnCount: session.turnCount,
    hintCount: session.hintCount,
    clarificationUsed: session.clarificationUsed,
    status: session.status,
    history: session.messages,
    observedGaps: session.observedGaps,
    summary: session.summary,
    iat: nowMs,
    exp: nowMs + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getStateSecret()).update(encoded).digest('hex');
  return `${encoded}.${sig}`;
}

/** Creates an initial signed session pair at Turn 0. */
export function createSignedInitialSession(): {
  session: TutorSessionState;
  stateToken: string;
} {
  const session: TutorSessionState = {
    sessionId: 'stateless',
    turnCount: 0,
    hintCount: 0,
    clarificationUsed: false,
    status: 'ACTIVE',
    messages: [],
    summary: null,
    observedGaps: [],
  };
  return { session, stateToken: signStateToken(session) };
}

function hasValidTokenSchema(raw: unknown, nowMs: number): raw is SignedTokenPayload {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false;
  const keys = Object.keys(raw);
  if (keys.some((k) => !ALLOWED_TOKEN_KEYS.has(k))) return false;

  const p = raw as Partial<SignedTokenPayload>;
  const validClaims =
    typeof p.iat === 'number' &&
    typeof p.exp === 'number' &&
    Number.isFinite(p.iat) &&
    Number.isFinite(p.exp) &&
    p.exp > p.iat &&
    nowMs <= p.exp;

  const validCounters =
    typeof p.turnCount === 'number' &&
    Number.isInteger(p.turnCount) &&
    p.turnCount >= 0 &&
    p.turnCount <= MAX_TURNS &&
    typeof p.hintCount === 'number' &&
    Number.isInteger(p.hintCount) &&
    p.hintCount >= 0 &&
    p.hintCount <= MAX_HINTS;

  return (
    validClaims &&
    validCounters &&
    typeof p.clarificationUsed === 'boolean' &&
    (p.status === 'ACTIVE' || p.status === 'ENDED') &&
    Array.isArray(p.history) &&
    Array.isArray(p.observedGaps)
  );
}

/** Verifies HMAC signature via timingSafeEqual, strict schema keys, iat/exp TTL, and invariants. */
export function verifyStateToken(token: unknown, nowMs = Date.now()): TutorSessionState | null {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig || !/^[0-9a-f]+$/i.test(providedSig)) return null;

  const expectedSig = crypto.createHmac('sha256', getStateSecret()).update(encoded).digest('hex');
  const providedBuf = Buffer.from(providedSig, 'hex');
  const expectedBuf = Buffer.from(expectedSig, 'hex');
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!hasValidTokenSchema(parsed, nowMs)) return null;
    return {
      sessionId: 'stateless',
      turnCount: parsed.turnCount,
      hintCount: parsed.hintCount,
      clarificationUsed: parsed.clarificationUsed,
      status: parsed.status,
      messages: parsed.history,
      observedGaps: parsed.observedGaps,
      summary: parsed.summary ?? null,
    };
  } catch {
    return null;
  }
}

/** Validates optional client search bounds (0 <= low <= high < 9) for cache keying. */
export function normalizeSearchBounds(low?: unknown, high?: unknown): { low: number; high: number } {
  const maxIdx = STAR_FREQUENCIES.length - 1;
  if (
    typeof low === 'number' &&
    typeof high === 'number' &&
    Number.isInteger(low) &&
    Number.isInteger(high) &&
    low >= 0 &&
    low <= high &&
    high <= maxIdx
  ) {
    return { low, high };
  }
  return { low: 0, high: maxIdx };
}

/** Validates an optional star index (0..8) for deterministic button cache keying. */
export function normalizeSelectedIndex(selectedIndex?: unknown): number | null {
  if (
    typeof selectedIndex === 'number' &&
    Number.isInteger(selectedIndex) &&
    selectedIndex >= 0 &&
    selectedIndex < STAR_FREQUENCIES.length
  ) {
    return selectedIndex;
  }
  return null;
}

/** Enforces monotonic state transitions (turn +0/+1, non-decreasing hints, bounded values). */
export function isValidMonotonicStep(prev: TutorSessionState, next: TutorSessionState): boolean {
  const turnDelta = next.turnCount - prev.turnCount;
  const hintDelta = next.hintCount - prev.hintCount;
  return (
    prev.status !== 'ENDED' &&
    turnDelta >= 0 &&
    turnDelta <= 1 &&
    hintDelta >= 0 &&
    hintDelta <= 1 &&
    next.turnCount <= MAX_TURNS &&
    next.hintCount <= MAX_HINTS
  );
}

function pruneStaleIps(hits: Map<string, number[]>, cutoff: number): void {
  for (const [key, timestamps] of hits) {
    if (timestamps.length === 0 || timestamps[timestamps.length - 1] <= cutoff) {
      hits.delete(key);
    }
    if (hits.size < MAX_TRACKED_IPS) return;
  }
  const oldestKey = hits.keys().next().value;
  if (oldestKey !== undefined) hits.delete(oldestKey);
}

/** Bounded sliding-window per-IP rate limiter (default: 30 requests/min). */
export function createRateLimiter(
  maxRequests = RATE_LIMIT_MAX_REQUESTS,
  windowMs = RATE_LIMIT_WINDOW_MS
) {
  const hits = new Map<string, number[]>();
  return {
    check(ip: string, nowMs = Date.now()): boolean {
      const cutoff = nowMs - windowMs;
      if (hits.size >= MAX_TRACKED_IPS && !hits.has(ip)) {
        pruneStaleIps(hits, cutoff);
      }
      const recent = (hits.get(ip) ?? []).filter((ts) => ts > cutoff);
      if (recent.length >= maxRequests) {
        hits.set(ip, recent);
        return false;
      }
      recent.push(nowMs);
      hits.set(ip, recent);
      return true;
    },
    middleware(req: Request, res: Response, next: NextFunction): void {
      const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
      if (!this.check(clientIp)) {
        res.status(429).json({
          error: 'Too many requests. Please wait a minute before trying again.',
        });
        return;
      }
      next();
    },
  };
}

/** Applies OWASP HTTP security headers on all responses. */
export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'"
  );
  next();
}
