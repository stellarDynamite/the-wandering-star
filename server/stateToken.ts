import crypto from 'node:crypto';
import { createInitialSession } from './stateMachine.js';
import type { ChatMessage, RunStatus, RunSummary, SessionState } from './types.js';

export interface SignedStatePayload {
  turnCount: number;
  hintCount: number;
  clarificationUsed: boolean;
  status: RunStatus;
  history: ChatMessage[];
  observedGaps: string[];
  summary: RunSummary | null;
}

function getStateSecret(): string {
  return process.env.STATE_SECRET || 'promptwars-default-secret';
}

export function signStateToken(session: SessionState): string {
  const payload: SignedStatePayload = {
    turnCount: session.turnCount,
    hintCount: session.hintCount,
    clarificationUsed: session.clarificationUsed,
    status: session.status,
    history: session.messages,
    observedGaps: session.observedGaps,
    summary: session.summary,
  };

  const encodedPayload = Buffer.from(
    JSON.stringify(payload),
    'utf8'
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getStateSecret())
    .update(encodedPayload)
    .digest('hex');

  return `${encodedPayload}.${signature}`;
}

export function createSignedInitialSession(): {
  session: SessionState;
  stateToken: string;
} {
  const session = createInitialSession('stateless');
  return {
    session,
    stateToken: signStateToken(session),
  };
}

export function verifyStateToken(token: unknown): SessionState | null {
  if (typeof token !== 'string' || !token.includes('.')) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig || !/^[0-9a-f]+$/i.test(providedSig)) {
    return null;
  }

  const expectedSig = crypto
    .createHmac('sha256', getStateSecret())
    .update(encodedPayload)
    .digest('hex');

  const providedBuf = Buffer.from(providedSig, 'hex');
  const expectedBuf = Buffer.from(expectedSig, 'hex');
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const rawJson = Buffer.from(encodedPayload, 'base64url').toString('utf8');
    const parsed = JSON.parse(rawJson) as Partial<SignedStatePayload>;

    if (
      typeof parsed.turnCount !== 'number' ||
      !Number.isInteger(parsed.turnCount) ||
      parsed.turnCount < 0 ||
      parsed.turnCount > 3 ||
      typeof parsed.hintCount !== 'number' ||
      !Number.isInteger(parsed.hintCount) ||
      parsed.hintCount < 0 ||
      parsed.hintCount > 2 ||
      typeof parsed.clarificationUsed !== 'boolean' ||
      (parsed.status !== 'ACTIVE' && parsed.status !== 'ENDED') ||
      !Array.isArray(parsed.history)
    ) {
      return null;
    }

    return {
      sessionId: 'stateless',
      turnCount: parsed.turnCount,
      hintCount: parsed.hintCount,
      clarificationUsed: parsed.clarificationUsed,
      status: parsed.status,
      messages: parsed.history,
      observedGaps: Array.isArray(parsed.observedGaps)
        ? parsed.observedGaps
        : [],
      summary: parsed.summary ?? null,
    };
  } catch {
    return null;
  }
}
