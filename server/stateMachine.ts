import {
  MAX_HINTS,
  MAX_HINTS_AFTER_CLARIFICATION,
  MAX_TURNS,
} from '../shared/constants.js';
import type {
  AllowedAction,
  Classification,
  RunSummary,
  TutorSessionState,
  UnderstandingLevel,
} from '../shared/types.js';
import { CONCEPT_CARD } from './conceptCard.js';

export interface TransitionPlan {
  nextTurnCount: number;
  nextHintCount: number;
  nextClarificationUsed: boolean;
  nextStatus: 'ACTIVE' | 'ENDED';
  allowedAction: AllowedAction;
  effectiveClassification: Classification;
  understandingLabel: UnderstandingLevel | null;
  solutionRevealed: boolean;
}

/** Creates a fresh Turn-0 session state. */
export function createInitialSession(
  sessionId = 'stateless'
): TutorSessionState {
  return {
    sessionId,
    turnCount: 0,
    hintCount: 0,
    clarificationUsed: false,
    status: 'ACTIVE',
    messages: [],
    summary: null,
    observedGaps: [],
  };
}

/** Returns the active hint cap (1 after Turn-1 clarification, 2 otherwise). */
export function getMaxHintsAllowed(clarificationUsed: boolean): number {
  return clarificationUsed ? MAX_HINTS_AFTER_CLARIFICATION : MAX_HINTS;
}

/** Computes a non-turn-consuming hint transition for the HUD Hint button. */
export function computeHintTransition(state: TutorSessionState): TransitionPlan {
  if (state.status !== 'ACTIVE' || state.turnCount >= MAX_TURNS) {
    throw new Error('Cannot provide hint: run has already ended.');
  }
  const maxHints = getMaxHintsAllowed(state.clarificationUsed);
  if (state.hintCount >= maxHints) {
    throw new Error('Hint limit reached for this run.');
  }
  const nextHintCount = state.hintCount + 1;
  return {
    nextTurnCount: state.turnCount,
    nextHintCount,
    nextClarificationUsed: state.clarificationUsed,
    nextStatus: 'ACTIVE',
    allowedAction: nextHintCount === 1 ? 'GIVE_HINT_1' : 'GIVE_HINT_2',
    effectiveClassification: state.hintCount === 0 ? 'INCORRECT' : 'PARTIAL',
    understandingLabel: null,
    solutionRevealed: false,
  };
}

/** Computes the deterministic next state transition for a submitted learner turn. */
export function computeTransition(
  state: TutorSessionState,
  classification: Classification
): TransitionPlan {
  if (state.status !== 'ACTIVE' || state.turnCount >= MAX_TURNS) {
    throw new Error('Cannot process turn: run has already ended.');
  }

  const nextTurnCount = state.turnCount + 1;

  if (classification === 'SHOW_SOLUTION') {
    return {
      nextTurnCount,
      nextHintCount: state.hintCount,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: 'ENDED',
      allowedAction: 'REVEAL_SOLUTION_FINAL',
      effectiveClassification: 'SHOW_SOLUTION',
      understandingLabel: 'Getting Started',
      solutionRevealed: true,
    };
  }

  if (classification === 'CORRECT') {
    return {
      nextTurnCount,
      nextHintCount: state.hintCount,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: 'ENDED',
      allowedAction: 'COMPLETE_SUCCESS',
      effectiveClassification: 'CORRECT',
      understandingLabel:
        state.hintCount === 0 ? 'Demonstrated Understanding' : 'Developing',
      solutionRevealed: false,
    };
  }

  if (classification === 'OFF_TOPIC' || classification === 'PROMPT_INJECTION') {
    if (nextTurnCount >= MAX_TURNS) {
      return {
        nextTurnCount,
        nextHintCount: state.hintCount,
        nextClarificationUsed: state.clarificationUsed,
        nextStatus: 'ENDED',
        allowedAction: 'REVEAL_SOLUTION_FINAL',
        effectiveClassification: classification,
        understandingLabel: 'Getting Started',
        solutionRevealed: true,
      };
    }
    return {
      nextTurnCount,
      nextHintCount: state.hintCount,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: 'ACTIVE',
      allowedAction: 'REDIRECT_INVALID',
      effectiveClassification: classification,
      understandingLabel: null,
      solutionRevealed: false,
    };
  }

  if (
    (classification === 'CLARIFICATION_NEEDED' ||
      classification === 'AMBIGUOUS_FRAGMENT') &&
    nextTurnCount === 1 &&
    !state.clarificationUsed
  ) {
    return {
      nextTurnCount,
      nextHintCount: state.hintCount,
      nextClarificationUsed: true,
      nextStatus: 'ACTIVE',
      allowedAction: 'ASK_CLARIFICATION',
      effectiveClassification: classification,
      understandingLabel: null,
      solutionRevealed: false,
    };
  }

  if (nextTurnCount >= MAX_TURNS) {
    return {
      nextTurnCount,
      nextHintCount: state.hintCount,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: 'ENDED',
      allowedAction: 'REVEAL_SOLUTION_FINAL',
      effectiveClassification: classification,
      understandingLabel: 'Getting Started',
      solutionRevealed: true,
    };
  }

  const maxHints = getMaxHintsAllowed(state.clarificationUsed);
  if (state.hintCount < maxHints) {
    const nextHintCount = state.hintCount + 1;
    return {
      nextTurnCount,
      nextHintCount,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: 'ACTIVE',
      allowedAction: nextHintCount === 1 ? 'GIVE_HINT_1' : 'GIVE_HINT_2',
      effectiveClassification: classification,
      understandingLabel: null,
      solutionRevealed: false,
    };
  }

  return {
    nextTurnCount,
    nextHintCount: state.hintCount,
    nextClarificationUsed: state.clarificationUsed,
    nextStatus: 'ACTIVE',
    allowedAction: 'REDIRECT_INVALID',
    effectiveClassification: classification,
    understandingLabel: null,
    solutionRevealed: false,
  };
}

/** Builds an evidence-based rationale string without synthetic percentages. */
export function buildEvidenceRationale(
  plan: TransitionPlan,
  observedGaps: string[]
): string {
  const turnsText = `${plan.nextTurnCount} of ${MAX_TURNS} turns used`;
  const hintsText = `${plan.nextHintCount} hint${plan.nextHintCount === 1 ? '' : 's'} used`;
  const clarText = plan.nextClarificationUsed
    ? 'a neutral clarifying question was used on Turn 1'
    : 'no clarifying question used';

  if (plan.understandingLabel === 'Demonstrated Understanding') {
    return `You traced every step of Binary Search for target ${CONCEPT_CARD.target} accurately and completely before receiving any hints (${turnsText}, ${hintsText}, ${clarText}).`;
  }

  if (plan.understandingLabel === 'Developing') {
    const gapNote =
      observedGaps.length > 0
        ? ` Earlier gap addressed: ${observedGaps[observedGaps.length - 1]}.`
        : '';
    return `You reached the complete, accurate trace for target ${CONCEPT_CARD.target} after guided scaffolding (${turnsText}, ${hintsText}).${gapNote}`;
  }

  if (plan.effectiveClassification === 'SHOW_SOLUTION') {
    return `The worked solution was requested on Turn ${plan.nextTurnCount} (${hintsText} prior to reveal), ending the run as Getting Started so you can review the full trace.`;
  }

  const gapSummary =
    observedGaps.length > 0
      ? ` Observed gaps during the run: ${observedGaps.join('; ')}.`
      : '';
  return `The run concluded after ${turnsText} (${hintsText}) without a complete Binary Search trace.${gapSummary}`;
}

/** Returns a deterministic next-step recommendation grounded in the Concept Card. */
export function buildDefaultNextStepRecommendation(
  label: UnderstandingLevel,
  observedGaps: string[]
): string {
  if (label === 'Demonstrated Understanding') {
    return `Try tracing Binary Search on this same Concept Card array [3, 8, 12, 17, 23, 31, 38, 42, 56] for an absent target such as ${CONCEPT_CARD.absentExtensionTarget}, showing how low crosses high to confirm the element is not present.`;
  }

  const gap = observedGaps[observedGaps.length - 1];
  if (label === 'Developing') {
    return gap
      ? `Reinforce the step you needed a hint on (${gap}) by tracing this Concept Card array for target 12 from low = 0, high = 8 without looking at the notes.`
      : `Practice tracing this same Concept Card array for target 12 from low = 0, high = 8, writing down every mid calculation and low/high bound update.`;
  }

  return gap
    ? `Review the Concept Card's mid = floor((low + high) / 2) and bound-update rules to address (${gap}), then start a new run and compute Iteration 1 (low = 0, high = 8) step by step.`
    : `Review how low = 0, high = 8, and mid = floor((low + high) / 2) narrow the search space in half each step, then start a new run and trace Iteration 1 first.`;
}

/** Builds the final run summary when status is ENDED. */
export function buildRunSummary(
  plan: TransitionPlan,
  observedGaps: string[],
  modelNextStepRecommendation?: string
): RunSummary | null {
  if (plan.nextStatus !== 'ENDED' || !plan.understandingLabel) {
    return null;
  }
  const cleaned = modelNextStepRecommendation?.trim();
  const nextStepRecommendation =
    cleaned && cleaned.length > 10
      ? cleaned
      : buildDefaultNextStepRecommendation(plan.understandingLabel, observedGaps);

  return {
    understandingLabel: plan.understandingLabel,
    rationale: buildEvidenceRationale(plan, observedGaps),
    nextStepRecommendation,
    solutionRevealed: plan.solutionRevealed,
    workedSolution: plan.solutionRevealed
      ? [...CONCEPT_CARD.workedSolution]
      : null,
    finalResultText: CONCEPT_CARD.finalResultText,
  };
}
