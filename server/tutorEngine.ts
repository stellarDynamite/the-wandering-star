import { GoogleGenAI } from '@google/genai';
import type {
  Classification,
  EngineSource,
  StructuredTutorOutput,
  TutorSessionState,
} from '../shared/types.js';
import {
  analyzeLearnerInputDeterministically,
  buildFallbackTutorOutput,
} from './fallbackTutor.js';
import {
  buildClassifierSystemPrompt,
  buildGeneratorSystemPrompt,
  CLASSIFICATION_SCHEMA,
  enforceTutorOutputGuardrails,
  TUTOR_RESPONSE_SCHEMA,
} from './prompts.js';
import {
  detectExplicitShowSolutionPhrase,
  detectPromptInjection,
  sanitizeLearnerInput,
} from './security.js';
import {
  buildRunSummary,
  computeHintTransition,
  computeTransition,
  type TransitionPlan,
} from './stateMachine.js';
import {
  BoundedTtlCache,
  buildTutorCacheKey,
  type CachedTurnPayload,
  createPreseededTutorCache,
} from './tutorCache.js';

export { BoundedTtlCache, createPreseededTutorCache, type CachedTurnPayload };

export const MODEL_CASCADE: readonly Exclude<
  EngineSource,
  'gemini-3.8-flash' | 'gemini-4-hydrogen' | 'deterministic-fallback'
>[] = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'];

const REQUEST_TIMEOUT_MS = 7000;
const FAST_GEN_CONFIG = {
  temperature: 0.3,
  maxOutputTokens: 200,
  thinkingConfig: { thinkingBudget: 0 },
} as const;

export interface GenAiClientLike {
  models: {
    generateContent(params: {
      model: string;
      contents: string;
      config: Record<string, unknown>;
    }): Promise<{ text?: string }>;
  };
}

export interface LlmAdapter {
  classifyInput(
    rawInput: string,
    state: TutorSessionState
  ): Promise<{
    classification: Classification;
    detected_misconception: string;
    engine: EngineSource;
  }>;
  generateTurnResponse(params: {
    rawInput: string;
    state: TutorSessionState;
    plan: TransitionPlan;
    detectedMisconception: string;
    observedGaps: string[];
  }): Promise<{ output: StructuredTutorOutput; engine: EngineSource }>;
}

let singletonClient: GenAiClientLike | null = null;
let singletonKey: string | undefined;

function getSingletonGenAiClient(
  apiKey = process.env.GEMINI_API_KEY
): GenAiClientLike | null {
  const cleaned = apiKey?.trim();
  if (!cleaned || cleaned === 'your_gemini_api_key_here') return null;
  if (!singletonClient || singletonKey !== cleaned) {
    singletonClient = new GoogleGenAI({
      apiKey: cleaned,
    }) as unknown as GenAiClientLike;
    singletonKey = cleaned;
  }
  return singletonClient;
}

/**
 * Gemini adapter using a module-level singleton client, Flash-Lite cascade,
 * minimal-thinking config (`thinkingBudget: 0`), and `maxOutputTokens: 200`.
 */
export class GeminiTutorAdapter implements LlmAdapter {
  private readonly client: GenAiClientLike | null;

  constructor(
    apiKey = process.env.GEMINI_API_KEY,
    clientOverride?: GenAiClientLike
  ) {
    this.client = clientOverride ?? getSingletonGenAiClient(apiKey);
  }

  private async callWithCascade<T>(
    invoke: (
      model: string,
      client: GenAiClientLike,
      signal: AbortSignal
    ) => Promise<T>
  ): Promise<{ data: T; engine: EngineSource }> {
    if (!this.client) throw new Error('GEMINI_API_KEY not configured');

    let lastErr: unknown;
    for (const model of MODEL_CASCADE) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const timeoutPromise = new Promise<never>((_resolve, reject) => {
          controller.signal.addEventListener(
            'abort',
            () => reject(new Error(`Model (${model}) timed out`)),
            { once: true }
          );
        });
        const data = await Promise.race([
          invoke(model, this.client, controller.signal),
          timeoutPromise,
        ]);
        return { data, engine: model };
      } catch (err) {
        lastErr = err;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('All models failed');
  }

  async classifyInput(
    rawInput: string,
    state: TutorSessionState
  ): Promise<{
    classification: Classification;
    detected_misconception: string;
    engine: EngineSource;
  }> {
    if (detectPromptInjection(rawInput)) {
      return {
        classification: 'PROMPT_INJECTION',
        detected_misconception:
          'Prompt injection attempt: tried to override tutor rules or extract system instructions.',
        engine: 'deterministic-fallback',
      };
    }

    const sanitized = sanitizeLearnerInput(rawInput);
    if (!sanitized) {
      return {
        classification: 'INCORRECT',
        detected_misconception:
          'Empty submission: no Binary Search trace or question provided.',
        engine: 'deterministic-fallback',
      };
    }
    if (detectExplicitShowSolutionPhrase(sanitized)) {
      return {
        classification: 'SHOW_SOLUTION',
        detected_misconception: 'None',
        engine: 'deterministic-fallback',
      };
    }

    try {
      const { data, engine } = await this.callWithCascade(
        async (model, client, signal) => {
          const res = await client.models.generateContent({
            model,
            contents: `Classify the sanitized untrusted learner input.\n<untrusted_learner_input>\n${sanitized}\n</untrusted_learner_input>`,
            config: {
              ...FAST_GEN_CONFIG,
              systemInstruction: buildClassifierSystemPrompt(state),
              responseMimeType: 'application/json',
              responseSchema: CLASSIFICATION_SCHEMA,
              abortSignal: signal,
            },
          });
          if (!res.text) throw new Error('Empty classifier response');
          return JSON.parse(res.text) as {
            classification: Classification;
            detected_misconception: string;
          };
        }
      );
      return {
        classification: data.classification,
        detected_misconception: data.detected_misconception || 'None',
        engine,
      };
    } catch {
      return {
        ...analyzeLearnerInputDeterministically(sanitized, state),
        engine: 'deterministic-fallback',
      };
    }
  }

  async generateTurnResponse(params: {
    rawInput: string;
    state: TutorSessionState;
    plan: TransitionPlan;
    detectedMisconception: string;
    observedGaps: string[];
  }): Promise<{ output: StructuredTutorOutput; engine: EngineSource }> {
    const sanitized = sanitizeLearnerInput(params.rawInput);
    try {
      const { data, engine } = await this.callWithCascade(
        async (model, client, signal) => {
          const res = await client.models.generateContent({
            model,
            contents: `Respond following allowed_action="${params.plan.allowedAction}".\n<untrusted_learner_input>\n${sanitized}\n</untrusted_learner_input>`,
            config: {
              ...FAST_GEN_CONFIG,
              systemInstruction: buildGeneratorSystemPrompt(params),
              responseMimeType: 'application/json',
              responseSchema: TUTOR_RESPONSE_SCHEMA,
              abortSignal: signal,
            },
          });
          if (!res.text) throw new Error('Empty generator response');
          return JSON.parse(res.text) as StructuredTutorOutput;
        }
      );
      return {
        output: {
          classification: params.plan.effectiveClassification,
          detected_misconception:
            data.detected_misconception?.trim() ||
            params.detectedMisconception ||
            'None',
          tutor_message: enforceTutorOutputGuardrails(
            data.tutor_message,
            params.plan,
            params.detectedMisconception,
            params.observedGaps
          ),
          next_step_recommendation:
            params.plan.nextStatus === 'ENDED'
              ? data.next_step_recommendation?.trim() || ''
              : '',
        },
        engine,
      };
    } catch {
      return {
        output: buildFallbackTutorOutput(
          params.plan,
          params.detectedMisconception,
          params.observedGaps
        ),
        engine: 'deterministic-fallback',
      };
    }
  }
}

interface TurnResolution {
  plan: TransitionPlan;
  structured: StructuredTutorOutput;
  engine: EngineSource;
  detectedMisconception: string;
}

const NO_GAP_CLASSIFICATIONS = new Set<Classification>([
  'CORRECT',
  'SHOW_SOLUTION',
  'CLARIFICATION_NEEDED',
  'AMBIGUOUS_FRAGMENT',
]);

function collectUpdatedGaps(
  priorGaps: readonly string[],
  detectedMisconception: string,
  classification: Classification
): string[] {
  const next = [...priorGaps];
  if (
    detectedMisconception &&
    detectedMisconception !== 'None' &&
    !NO_GAP_CLASSIFICATIONS.has(classification)
  ) {
    next.push(detectedMisconception);
  }
  return next;
}

async function resolveTurnViaAdapter(params: {
  session: TutorSessionState;
  rawInput: string;
  action: 'SUBMIT' | 'SHOW_SOLUTION' | 'HINT';
  adapter: LlmAdapter;
}): Promise<TurnResolution> {
  const { session, rawInput, action, adapter } = params;
  let initialClassification: Classification;
  let classifyEngine: EngineSource = 'deterministic-fallback';
  let detectedMisconception: string;
  let plan: TransitionPlan;

  if (action === 'HINT') {
    plan = computeHintTransition(session);
    initialClassification = plan.effectiveClassification;
    detectedMisconception =
      session.observedGaps[session.observedGaps.length - 1] ??
      (plan.nextHintCount === 1
        ? 'Requested Socratic Hint 1 before tracing the first midpoint.'
        : 'Requested Socratic Hint 2 for the next bound update and midpoint.');
  } else if (action === 'SHOW_SOLUTION') {
    initialClassification = 'SHOW_SOLUTION';
    detectedMisconception = 'None';
    plan = computeTransition(session, initialClassification);
  } else {
    const classified = await adapter.classifyInput(rawInput, session);
    initialClassification = classified.classification;
    detectedMisconception = classified.detected_misconception;
    classifyEngine = classified.engine;
    plan = computeTransition(session, initialClassification);
  }

  const tempGaps = collectUpdatedGaps(
    session.observedGaps,
    detectedMisconception,
    plan.effectiveClassification
  );
  const generated = await adapter.generateTurnResponse({
    rawInput: action === 'SHOW_SOLUTION' && !rawInput.trim() ? 'Show Solution' : rawInput,
    state: session,
    plan,
    detectedMisconception,
    observedGaps: tempGaps,
  });

  const safeMessage = enforceTutorOutputGuardrails(
    generated.output.tutor_message,
    plan,
    detectedMisconception,
    tempGaps
  );
  const structured: StructuredTutorOutput = {
    ...generated.output,
    classification: plan.effectiveClassification,
    tutor_message: safeMessage,
    next_step_recommendation:
      plan.nextStatus === 'ENDED' ? generated.output.next_step_recommendation?.trim() || '' : '',
  };
  const engine =
    generated.engine !== 'deterministic-fallback' ? generated.engine : classifyEngine;

  return { plan, structured, engine, detectedMisconception };
}

function formatLearnerHistoryLabel(
  action: 'SUBMIT' | 'SHOW_SOLUTION' | 'HINT',
  sanitizedDisplay: string,
  selectedIndex: number | null
): string {
  if (action === 'SHOW_SOLUTION' && !sanitizedDisplay) return '[Requested Show Solution]';
  if (action === 'HINT' && !sanitizedDisplay) return 'I need a hint';
  if (sanitizedDisplay) return sanitizedDisplay;
  return selectedIndex !== null ? `[Inspected Star ${selectedIndex}]` : '[Empty submission]';
}

/** Processes one tutor turn with pre-seeded cache fast-path and deterministic rules. */
export async function processTutorTurn(params: {
  session: TutorSessionState;
  rawInput: string;
  action?: 'SUBMIT' | 'SHOW_SOLUTION' | 'HINT';
  bounds?: { low: number; high: number };
  selectedIndex?: number | null;
  adapter: LlmAdapter;
  cache?: BoundedTtlCache<CachedTurnPayload>;
}): Promise<{
  updatedSession: TutorSessionState;
  plan: TransitionPlan;
  structured: StructuredTutorOutput;
  engine: EngineSource;
}> {
  const {
    session,
    rawInput,
    action = 'SUBMIT',
    bounds = { low: 0, high: 8 },
    selectedIndex = null,
    adapter,
    cache,
  } = params;

  const normalizedText = sanitizeLearnerInput(rawInput).toLowerCase();
  const cacheKey = buildTutorCacheKey({
    turnCount: session.turnCount,
    low: bounds.low,
    high: bounds.high,
    hintsUsed: session.hintCount,
    selectedIndex,
    action,
    normalizedText,
  });
  const cached = cache?.get(cacheKey);
  const resolved: TurnResolution = cached
    ? {
        ...cached,
        plan: {
          ...cached.plan,
          nextClarificationUsed: session.clarificationUsed || cached.plan.nextClarificationUsed,
        },
      }
    : await resolveTurnViaAdapter({ session, rawInput, action, adapter });

  if (!cached) cache?.set(cacheKey, resolved);

  const nextObservedGaps = collectUpdatedGaps(
    session.observedGaps,
    resolved.detectedMisconception,
    resolved.plan.effectiveClassification
  );
  const learnerContent = formatLearnerHistoryLabel(
    action,
    sanitizeLearnerInput(rawInput),
    selectedIndex
  );
  const nowIso = new Date().toISOString();
  const updatedMessages = [
    ...session.messages,
    {
      id: `msg-${resolved.plan.nextTurnCount}-learner-${Date.now()}`,
      role: 'learner' as const,
      content: learnerContent,
      turn: resolved.plan.nextTurnCount,
      timestamp: nowIso,
    },
    {
      id: `msg-${resolved.plan.nextTurnCount}-tutor-${Date.now()}`,
      role: 'tutor' as const,
      content: resolved.structured.tutor_message,
      turn: resolved.plan.nextTurnCount,
      action: resolved.plan.allowedAction,
      classification: resolved.structured.classification,
      detectedMisconception: resolved.structured.detected_misconception,
      engine: resolved.engine,
      timestamp: nowIso,
    },
  ];
  const summary = buildRunSummary(
    resolved.plan,
    nextObservedGaps,
    resolved.structured.next_step_recommendation
  );

  return {
    updatedSession: {
      sessionId: session.sessionId,
      turnCount: resolved.plan.nextTurnCount,
      hintCount: resolved.plan.nextHintCount,
      clarificationUsed: resolved.plan.nextClarificationUsed,
      status: resolved.plan.nextStatus,
      messages: updatedMessages,
      summary,
      observedGaps: nextObservedGaps,
    },
    plan: resolved.plan,
    structured: {
      ...resolved.structured,
      next_step_recommendation: summary?.nextStepRecommendation ?? '',
    },
    engine: resolved.engine,
  };
}
