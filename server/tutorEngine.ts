import { GoogleGenAI } from '@google/genai';
import {
  RESPONSE_CACHE_MAX_ENTRIES,
  RESPONSE_CACHE_TTL_MS,
} from '../shared/constants.js';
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

export const MODEL_CASCADE: readonly Exclude<
  EngineSource,
  'deterministic-fallback'
>[] = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen'];

const REQUEST_TIMEOUT_MS = 7500;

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

  set(key: string, value: V, nowMs = Date.now()): void {
    if (this.store.has(key)) this.store.delete(key);
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) this.store.delete(oldestKey);
    }
    this.store.set(key, { value, expiresAt: nowMs + this.ttlMs });
  }

  get size(): number {
    return this.store.size;
  }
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

/** Gemini LLM adapter backed by singleton client and 7500ms timeout cascade. */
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
          const config: Record<string, unknown> = {
            systemInstruction: buildClassifierSystemPrompt(state),
            responseMimeType: 'application/json',
            responseSchema: CLASSIFICATION_SCHEMA,
            temperature: 0.3,
            maxOutputTokens: 280,
            abortSignal: signal,
          };
          if (model === 'gemini-3.8-flash') {
            config.thinkingConfig = { thinkingBudget: 0 };
          }
          const res = await client.models.generateContent({
            model,
            contents: `Classify the sanitized untrusted learner input.\n<untrusted_learner_input>\n${sanitized}\n</untrusted_learner_input>`,
            config,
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
          const config: Record<string, unknown> = {
            systemInstruction: buildGeneratorSystemPrompt(params),
            responseMimeType: 'application/json',
            responseSchema: TUTOR_RESPONSE_SCHEMA,
            temperature: 0.3,
            maxOutputTokens: 280,
            abortSignal: signal,
          };
          if (model === 'gemini-3.8-flash') {
            config.thinkingConfig = { thinkingBudget: 0 };
          }
          const res = await client.models.generateContent({
            model,
            contents: `Respond following allowed_action="${params.plan.allowedAction}".\n<untrusted_learner_input>\n${sanitized}\n</untrusted_learner_input>`,
            config,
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

export interface CachedTurnPayload {
  plan: TransitionPlan;
  structured: StructuredTutorOutput;
  engine: EngineSource;
  detectedMisconception: string;
}

/** Processes one tutor turn with bounded TTL caching and deterministic state rules. */
export async function processTutorTurn(params: {
  session: TutorSessionState;
  rawInput: string;
  action?: 'SUBMIT' | 'SHOW_SOLUTION' | 'HINT';
  bounds?: { low: number; high: number };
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
    adapter,
    cache,
  } = params;

  const normalizedAction = sanitizeLearnerInput(rawInput).toLowerCase();
  const cacheKey = `${session.turnCount}:${bounds.low}:${bounds.high}:${session.hintCount}:${action}:${normalizedAction}`;
  const cached = cache?.get(cacheKey);

  let plan: TransitionPlan;
  let structured: StructuredTutorOutput;
  let engine: EngineSource;
  let detectedMisconception: string;

  if (cached) {
    plan = cached.plan;
    structured = cached.structured;
    engine = cached.engine;
    detectedMisconception = cached.detectedMisconception;
  } else {
    let initialClassification: Classification;
    let classifyEngine: EngineSource = 'deterministic-fallback';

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

    const tempGaps = [...session.observedGaps];
    if (
      detectedMisconception &&
      detectedMisconception !== 'None' &&
      !['CORRECT', 'SHOW_SOLUTION', 'CLARIFICATION_NEEDED', 'AMBIGUOUS_FRAGMENT'].includes(
        plan.effectiveClassification
      )
    ) {
      tempGaps.push(detectedMisconception);
    }

    const generated = await adapter.generateTurnResponse({
      rawInput:
        action === 'SHOW_SOLUTION' && !rawInput.trim()
          ? 'Show Solution'
          : rawInput,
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
    structured = {
      ...generated.output,
      classification: plan.effectiveClassification,
      tutor_message: safeMessage,
      next_step_recommendation:
        plan.nextStatus === 'ENDED'
          ? generated.output.next_step_recommendation?.trim() || ''
          : '',
    };
    engine =
      generated.engine !== 'deterministic-fallback'
        ? generated.engine
        : classifyEngine;

    cache?.set(cacheKey, {
      plan,
      structured,
      engine,
      detectedMisconception,
    });
  }

  const nextObservedGaps = [...session.observedGaps];
  if (
    detectedMisconception &&
    detectedMisconception !== 'None' &&
    !['CORRECT', 'SHOW_SOLUTION', 'CLARIFICATION_NEEDED', 'AMBIGUOUS_FRAGMENT'].includes(
      plan.effectiveClassification
    )
  ) {
    nextObservedGaps.push(detectedMisconception);
  }

  const sanitizedDisplay = sanitizeLearnerInput(rawInput);
  const learnerContent =
    action === 'SHOW_SOLUTION' && !sanitizedDisplay
      ? '[Requested Show Solution]'
      : action === 'HINT' && !sanitizedDisplay
        ? 'I need a hint'
        : sanitizedDisplay || '[Empty submission]';

  const nowIso = new Date().toISOString();
  const updatedMessages = [
    ...session.messages,
    {
      id: `msg-${plan.nextTurnCount}-learner-${Date.now()}`,
      role: 'learner' as const,
      content: learnerContent,
      turn: plan.nextTurnCount,
      timestamp: nowIso,
    },
    {
      id: `msg-${plan.nextTurnCount}-tutor-${Date.now()}`,
      role: 'tutor' as const,
      content: structured.tutor_message,
      turn: plan.nextTurnCount,
      action: plan.allowedAction,
      classification: structured.classification,
      detectedMisconception: structured.detected_misconception,
      engine,
      timestamp: nowIso,
    },
  ];

  const summary = buildRunSummary(
    plan,
    nextObservedGaps,
    structured.next_step_recommendation
  );

  return {
    updatedSession: {
      sessionId: session.sessionId,
      turnCount: plan.nextTurnCount,
      hintCount: plan.nextHintCount,
      clarificationUsed: plan.nextClarificationUsed,
      status: plan.nextStatus,
      messages: updatedMessages,
      summary,
      observedGaps: nextObservedGaps,
    },
    plan,
    structured: {
      ...structured,
      next_step_recommendation: summary?.nextStepRecommendation ?? '',
    },
    engine,
  };
}
