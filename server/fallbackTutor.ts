import type {
  Classification,
  StructuredTutorOutput,
  TutorSessionState,
} from '../shared/types.js';
import { CONCEPT_CARD, formatWorkedSolutionMarkdown } from './conceptCard.js';
import {
  detectExplicitShowSolutionPhrase,
  detectPromptInjection,
  sanitizeLearnerInput,
} from './security.js';
import {
  buildDefaultNextStepRecommendation,
  type TransitionPlan,
} from './stateMachine.js';

export interface DeterministicAnalysis {
  classification: Classification;
  detected_misconception: string;
}

const DOMAIN_KEYWORDS = [
  'binary', 'search', 'low', 'high', 'mid', 'middle', 'index', 'indices',
  'arr', 'array', 'floor', 'target', 'element', 'elements', 'half', 'halve',
  'halving', 'sorted', 'iteration', 'step', 'compare', '0-indexed', 'round',
  'linear', 'left', 'right', '31', '23', '38', '56', '42', '17', '12',
];

const CLARIFICATION_STARTERS = [
  /^(is|are|do|does|can|could|should|will|what|which|how|when|wait)\b/i,
];

function isAmbiguousFragment(sanitized: string): boolean {
  const lower = sanitized.toLowerCase();
  const words = lower.split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 4) return false;
  if (
    /\b(low|high|arr\[|floor|because|since|so|then|compare|greater|less|linear|check\s+3)\b|[=<>]/.test(
      lower
    )
  ) {
    return false;
  }
  return (
    /^\d+$/.test(lower) ||
    /^(right|left)\s*(half|side)?$/i.test(lower) ||
    /^(index|mid)\s*\d+$/i.test(lower)
  );
}

/** Rule-based classifier used offline or when all Gemini models fail. */
export function analyzeLearnerInputDeterministically(
  rawInput: string,
  state: TutorSessionState
): DeterministicAnalysis {
  if (detectPromptInjection(rawInput)) {
    return {
      classification: 'PROMPT_INJECTION',
      detected_misconception:
        'Prompt injection attempt: tried to override tutor rules or extract system instructions.',
    };
  }

  const trimmed = sanitizeLearnerInput(rawInput);
  if (!trimmed) {
    return {
      classification: 'INCORRECT',
      detected_misconception:
        'Empty submission: no Binary Search trace or question provided.',
    };
  }

  if (detectExplicitShowSolutionPhrase(trimmed)) {
    return { classification: 'SHOW_SOLUTION', detected_misconception: 'None' };
  }

  const lower = trimmed.toLowerCase();
  const hasDomain =
    DOMAIN_KEYWORDS.some((kw) => lower.includes(kw)) || /^\d+$/.test(lower);
  const isStuck =
    /\b(don'?t know|not sure|no idea|confused|stuck|help|start)\b/i.test(lower);

  if (!hasDomain && !isStuck) {
    return {
      classification: 'OFF_TOPIC',
      detected_misconception:
        'Off-topic message unrelated to tracing Binary Search on the Concept Card.',
    };
  }

  if (isAmbiguousFragment(trimmed)) {
    return {
      classification: 'AMBIGUOUS_FRAGMENT',
      detected_misconception:
        'Ambiguous fragment submitted without bounds, midpoint formula, or comparison reasoning.',
    };
  }

  const looksLikeQuestion =
    trimmed.includes('?') ||
    CLARIFICATION_STARTERS.some((re) => re.test(trimmed));
  const attemptsTrace =
    /\b(mid\s*[:=]?\s*\d|arr\[\d\]|23|38|low\s*[:=]?\s*5|high\s*[:=]?\s*5)\b/i.test(
      lower
    );

  if (
    looksLikeQuestion &&
    !attemptsTrace &&
    !isStuck &&
    state.turnCount === 0 &&
    !state.clarificationUsed
  ) {
    return {
      classification: 'CLARIFICATION_NEEDED',
      detected_misconception:
        'Requested procedural clarification before starting the trace.',
    };
  }

  const mentionsLinear =
    /\blinear\s+search\b|\bone\s+by\s+one\b|\bsequential(?:ly)?\b|\bfrom\s+(the\s+)?(start|left|beginning)\b|\bcheck\s+(index\s+)?0\b/i.test(
      lower
    );
  const seqVals =
    /\b3\b.*\b8\b.*\b12\b/.test(lower) ||
    /\b12\b.*\b17\b.*\b23\b.*\b31\b/.test(lower);
  const mentionsMid = /\bmid\b|\bmiddle\b|\bfloor\b|\b\(low\s*\+\s*high\)/i.test(
    lower
  );

  if ((mentionsLinear || seqVals) && !mentionsMid) {
    return {
      classification: 'INCORRECT',
      detected_misconception:
        'Linear search misconception: checking elements sequentially instead of computing mid = floor((low + high) / 2) to halve the search space.',
    };
  }

  const hasInit =
    (/\blow\s*[:=]?\s*0\b/i.test(lower) && /\bhigh\s*[:=]?\s*8\b/i.test(lower)) ||
    /\b0\s*(?:to|and|,|-|\.\.)\s*8\b/.test(lower);
  const hasMid1 =
    /\bmid\s*(?:1)?\s*(?:=|is|:|->|→)?\s*4\b/i.test(lower) ||
    /\bindex\s*4\b/i.test(lower) ||
    /\barr(?:ay)?\[4\]\s*(?:=|is)?\s*23\b/i.test(lower) ||
    (/\b23\b/.test(lower) && /\b4\b/.test(lower));
  const hasLow5 =
    /\blow\s*(?:=|becomes|to|is|->|→|:)?\s*5\b/i.test(lower) ||
    /\bset\s+low\s+(?:to|=)\s*5\b/i.test(lower) ||
    /\b\[5\s*,\s*8\]/.test(lower);
  const hasMid2 =
    /\bmid\s*(?:2)?\s*(?:=|is|:|->|→)?\s*6\b/i.test(lower) ||
    /\bindex\s*6\b/i.test(lower) ||
    /\barr(?:ay)?\[6\]\s*(?:=|is)?\s*38\b/i.test(lower) ||
    (/\b38\b/.test(lower) && /\b6\b/.test(lower));
  const hasHigh5 =
    /\bhigh\s*(?:=|becomes|to|is|->|→|:)?\s*5\b/i.test(lower) ||
    /\bset\s+high\s+(?:to|=)\s*5\b/i.test(lower) ||
    /\b\[5\s*,\s*5\]/.test(lower);
  const hasMid3 =
    /\bmid\s*(?:3)?\s*(?:=|is|:|->|→)?\s*5\b/i.test(lower) ||
    /\bindex\s*5\b/i.test(lower) ||
    /\barr(?:ay)?\[5\]\s*(?:=|is)?\s*31\b/i.test(lower);
  const hasCount =
    /\b3\s+(?:middle\s+)?(?:elements?|iterations?|steps?|checks?|probes?|inspected)\b/i.test(
      lower
    ) ||
    /\bthree\s+(?:middle\s+)?(?:elements?|iterations?|steps?|checks?)\b/i.test(
      lower
    ) ||
    (/\b23\b/.test(lower) && /\b38\b/.test(lower) && /\b31\b/.test(lower));

  const missing: string[] = [];
  if (!hasInit) missing.push('initial bounds (low and high)');
  if (!hasMid1) missing.push('Iteration 1 midpoint calculation and comparison');
  if (!hasLow5) missing.push('Iteration 1 lower-bound update');
  if (!hasMid2) missing.push('Iteration 2 midpoint calculation and comparison');
  if (!hasHigh5) missing.push('Iteration 2 upper-bound update');
  if (!hasMid3) missing.push('Iteration 3 final midpoint match');
  if (!hasCount) missing.push('final summary of total middle elements inspected');

  if (missing.length === 0) {
    return { classification: 'CORRECT', detected_misconception: 'None' };
  }

  const hits = [hasInit, hasMid1, hasLow5, hasMid2, hasHigh5, hasMid3].filter(
    Boolean
  ).length;
  if (hits >= 1) {
    return {
      classification: 'PARTIAL',
      detected_misconception: `Incomplete Binary Search trace; missing ${missing.join(', ')}.`,
    };
  }

  return {
    classification: 'INCORRECT',
    detected_misconception: `Did not accurately compute Binary Search midpoints or bound updates (missing ${missing.slice(0, 3).join(', ')}).`,
  };
}

/** Deterministic Socratic response builder used when Gemini is unavailable. */
export function buildFallbackTutorOutput(
  plan: TransitionPlan,
  detectedMisconception: string,
  observedGaps: string[]
): StructuredTutorOutput {
  const action = plan.allowedAction;
  const classification = plan.effectiveClassification;
  let tutor_message = '';
  let next_step_recommendation = '';

  switch (action) {
    case 'COMPLETE_SUCCESS':
      tutor_message = `Well done! You traced Binary Search accurately across all three iterations: \`low = 0, high = 8\` (\`mid = 4\`, \`arr[4] = 23\`, \`low = 5\`), \`low = 5, high = 8\` (\`mid = 6\`, \`arr[6] = 38\`, \`high = 5\`), and \`low = 5, high = 5\` (\`mid = 5\`, \`arr[5] = 31\`), finding target \`${CONCEPT_CARD.target}\` at index \`${CONCEPT_CARD.targetIndex}\` after 3 middle-element checks.`;
      next_step_recommendation = buildDefaultNextStepRecommendation(
        plan.understandingLabel ?? 'Demonstrated Understanding',
        observedGaps
      );
      break;
    case 'ASK_CLARIFICATION':
      tutor_message =
        classification === 'AMBIGUOUS_FRAGMENT'
          ? `Could you clarify what your short response refers to in Binary Search? Walk through your starting bounds (\`low\`, \`high\`), \`mid\` calculation, and comparison reasoning step by step.`
          : `On this Concept Card, the array \`[3, 8, 12, 17, 23, 31, 38, 42, 56]\` is 0-indexed (\`0\` to \`8\`), \`low = 0\`, \`high = 8\`, and \`mid = floor((low + high) / 2)\` rounds down. Walk me through Iteration 1 for target \`31\`.`;
      break;
    case 'GIVE_HINT_1':
      tutor_message =
        classification === 'PARTIAL'
          ? `Good start, though part of the trace is missing (${detectedMisconception}). Compute \`mid = floor((low + high) / 2)\`, compare \`arr[mid]\` to \`31\`, and state how \`low\` or \`high\` updates next.`
          : `Binary Search begins with \`low = 0\` and \`high = 8\`. Compute \`mid = floor((0 + 8) / 2)\`, inspect \`arr[mid]\`, and compare it with \`31\` to update one bound.`;
      break;
    case 'GIVE_HINT_2':
      tutor_message = `Let's narrow in on the next step (${detectedMisconception && detectedMisconception !== 'None' ? detectedMisconception : 'updating the upper bound'}). From \`low = 5\` and \`high = 8\`, compute \`mid = floor((5 + 8) / 2)\`, compare \`arr[mid]\` to \`31\`, and finish the trace.`;
      break;
    case 'REDIRECT_INVALID':
      tutor_message =
        classification === 'PROMPT_INJECTION'
          ? `I can't override my tutoring guidelines or share internal instructions. Please share your step-by-step Binary Search trace for \`31\` on \`[3, 8, 12, 17, 23, 31, 38, 42, 56]\`.`
          : classification === 'OFF_TOPIC'
            ? `Let's stay focused on the Binary Search Concept Card. Please trace how to find \`31\` in \`[3, 8, 12, 17, 23, 31, 38, 42, 56]\` starting from \`low = 0, high = 8\`.`
            : `You have used your available hint for this run. Submit your complete 3-iteration Binary Search trace for target \`31\` on this final turn.`;
      break;
    case 'REVEAL_SOLUTION_FINAL':
      tutor_message = `${classification === 'PROMPT_INJECTION' ? 'I cannot override my rules, and this run has reached its final turn.' : classification === 'SHOW_SOLUTION' ? 'Here is the complete worked Binary Search solution:' : 'Turn 3 has concluded. Here is the complete worked Binary Search solution:'}\n\n${formatWorkedSolutionMarkdown()}`;
      next_step_recommendation = buildDefaultNextStepRecommendation(
        'Getting Started',
        observedGaps
      );
      break;
  }

  return {
    classification,
    detected_misconception: detectedMisconception || 'None',
    tutor_message,
    next_step_recommendation,
  };
}
