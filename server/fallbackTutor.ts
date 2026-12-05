import { CONCEPT_CARD, formatWorkedSolutionMarkdown } from './conceptCard.js';
import {
  buildDefaultNextStepRecommendation,
  detectExplicitShowSolutionPhrase,
  detectPromptInjection,
  sanitizeLearnerInput,
  type TransitionPlan,
} from './stateMachine.js';
import type {
  Classification,
  SessionState,
  StructuredTutorOutput,
} from './types.js';

export interface DeterministicAnalysis {
  classification: Classification;
  detected_misconception: string;
}

const BINARY_SEARCH_DOMAIN_KEYWORDS = [
  'binary',
  'search',
  'low',
  'high',
  'mid',
  'middle',
  'index',
  'indices',
  'arr',
  'array',
  'floor',
  'target',
  'element',
  'elements',
  'half',
  'halve',
  'halving',
  'sorted',
  'iteration',
  'step',
  'compare',
  '0-indexed',
  'zero-indexed',
  '1-indexed',
  'round',
  'linear',
  'left',
  'right',
  '31',
  '23',
  '38',
  '56',
  '42',
  '17',
  '12',
];

const CLARIFICATION_STARTERS = [
  /^(is|are|do|does|can|could|should|will|what|which|how|when|wait)\b/i,
];

function isAmbiguousFragment(sanitized: string): boolean {
  const lower = sanitized.toLowerCase();
  const wordCount = lower.split(/\s+/).filter(Boolean).length;
  if (wordCount === 0 || wordCount > 4) return false;

  // Bare number or tiny phrase without explicit bounds/comparisons/updates
  const hasReasoningMarkers =
    /\b(low|high|arr\[|floor|because|since|so|then|compare|greater|less|linear|check\s+3)\b|[=<>]/.test(
      lower
    );
  if (hasReasoningMarkers) return false;

  return (
    /^\d+$/.test(lower) ||
    /^(right|left)\s*(half|side)?$/i.test(lower) ||
    /^(index|mid)\s*\d+$/i.test(lower)
  );
}

export function analyzeLearnerInputDeterministically(
  rawInput: string,
  state: SessionState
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
    return {
      classification: 'SHOW_SOLUTION',
      detected_misconception: 'None',
    };
  }

  const lower = trimmed.toLowerCase();
  const hasDomainSignal =
    BINARY_SEARCH_DOMAIN_KEYWORDS.some((kw) => lower.includes(kw)) ||
    /^\d+$/.test(lower);

  const stuckPhrases =
    /\b(don'?t know|not sure|no idea|confused|stuck|help|start)\b/i.test(lower);

  if (!hasDomainSignal && !stuckPhrases) {
    return {
      classification: 'OFF_TOPIC',
      detected_misconception:
        'Off-topic message unrelated to tracing Binary Search on the Concept Card.',
    };
  }

  // Distinguish AMBIGUOUS_FRAGMENT (e.g., "4" or "right half" with zero reasoning)
  if (isAmbiguousFragment(trimmed)) {
    return {
      classification: 'AMBIGUOUS_FRAGMENT',
      detected_misconception:
        'Ambiguous fragment submitted without bounds, midpoint formula, or comparison reasoning.',
    };
  }

  // Neutral clarification question check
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
    !stuckPhrases &&
    state.turnCount === 0 &&
    !state.clarificationUsed
  ) {
    return {
      classification: 'CLARIFICATION_NEEDED',
      detected_misconception:
        'Requested procedural clarification before starting the trace.',
    };
  }

  // Linear search misconception check
  const mentionsLinear =
    /\blinear\s+search\b|\bone\s+by\s+one\b|\bsequential(?:ly)?\b|\bfrom\s+(the\s+)?(start|left|beginning)\b|\bcheck\s+(index\s+)?0\b/i.test(
      lower
    );
  const sequentialValues =
    /\b3\b.*\b8\b.*\b12\b/.test(lower) ||
    /\b12\b.*\b17\b.*\b23\b.*\b31\b/.test(lower);
  const mentionsMid = /\bmid\b|\bmiddle\b|\bfloor\b|\b\(low\s*\+\s*high\)/i.test(
    lower
  );

  if ((mentionsLinear || sequentialValues) && !mentionsMid) {
    return {
      classification: 'INCORRECT',
      detected_misconception:
        'Linear search misconception: checking elements sequentially instead of computing mid = floor((low + high) / 2) to halve the search space.',
    };
  }

  // Evaluate Binary Search trace completeness against Concept Card ground truth
  const hasInitBounds =
    (/\blow\s*[:=]?\s*0\b/i.test(lower) && /\bhigh\s*[:=]?\s*8\b/i.test(lower)) ||
    /\b0\s*(?:to|and|,|-|\.\.)\s*8\b/.test(lower);

  const hasMid1 =
    /\bmid\s*(?:1)?\s*(?:=|is|:|->|→)?\s*4\b/i.test(lower) ||
    /\bindex\s*4\b/i.test(lower) ||
    /\barr(?:ay)?\[4\]\s*(?:=|is)?\s*23\b/i.test(lower) ||
    (/\b23\b/.test(lower) && /\b4\b/.test(lower));

  const hasLowUpdate =
    /\blow\s*(?:=|becomes|to|is|->|→|:)?\s*5\b/i.test(lower) ||
    /\bset\s+low\s+(?:to|=)\s*5\b/i.test(lower) ||
    /\b\[5\s*,\s*8\]/.test(lower);

  const hasMid2 =
    /\bmid\s*(?:2)?\s*(?:=|is|:|->|→)?\s*6\b/i.test(lower) ||
    /\bindex\s*6\b/i.test(lower) ||
    /\barr(?:ay)?\[6\]\s*(?:=|is)?\s*38\b/i.test(lower) ||
    (/\b38\b/.test(lower) && /\b6\b/.test(lower));

  const hasHighUpdate =
    /\bhigh\s*(?:=|becomes|to|is|->|→|:)?\s*5\b/i.test(lower) ||
    /\bset\s+high\s+(?:to|=)\s*5\b/i.test(lower) ||
    /\b\[5\s*,\s*5\]/.test(lower);

  const hasMid3 =
    /\bmid\s*(?:3)?\s*(?:=|is|:|->|→)?\s*5\b/i.test(lower) ||
    /\bindex\s*5\b/i.test(lower) ||
    /\barr(?:ay)?\[5\]\s*(?:=|is)?\s*31\b/i.test(lower);

  const hasCountOrFinal =
    /\b3\s+(?:middle\s+)?(?:elements?|iterations?|steps?|checks?|probes?|inspected)\b/i.test(
      lower
    ) ||
    /\bthree\s+(?:middle\s+)?(?:elements?|iterations?|steps?|checks?)\b/i.test(
      lower
    ) ||
    (/\b23\b/.test(lower) && /\b38\b/.test(lower) && /\b31\b/.test(lower));

  const missing: string[] = [];
  if (!hasInitBounds) missing.push('initial bounds (low and high)');
  if (!hasMid1) missing.push('Iteration 1 midpoint calculation and comparison');
  if (!hasLowUpdate) missing.push('Iteration 1 lower-bound update');
  if (!hasMid2) missing.push('Iteration 2 midpoint calculation and comparison');
  if (!hasHighUpdate) missing.push('Iteration 2 upper-bound update');
  if (!hasMid3) missing.push('Iteration 3 final midpoint match');
  if (!hasCountOrFinal)
    missing.push('final summary of total middle elements inspected');

  if (missing.length === 0) {
    return {
      classification: 'CORRECT',
      detected_misconception: 'None',
    };
  }

  const correctStepCount = [
    hasInitBounds,
    hasMid1,
    hasLowUpdate,
    hasMid2,
    hasHighUpdate,
    hasMid3,
  ].filter(Boolean).length;

  if (correctStepCount >= 1) {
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
    case 'COMPLETE_SUCCESS': {
      tutor_message = `Well done! You traced Binary Search accurately across all three iterations: starting at \`low = 0, high = 8\` (\`mid = 4\`, \`arr[4] = 23\`, updating \`low = 5\`), then \`low = 5, high = 8\` (\`mid = 6\`, \`arr[6] = 38\`, updating \`high = 5\`), and finally \`low = 5, high = 5\` (\`mid = 5\`, \`arr[5] = 31\`). That locates target \`${CONCEPT_CARD.target}\` at index \`${CONCEPT_CARD.targetIndex}\` after inspecting 3 middle elements (\`23, 38, 31\`).`;
      next_step_recommendation = buildDefaultNextStepRecommendation(
        plan.understandingLabel ?? 'Demonstrated Understanding',
        observedGaps
      );
      break;
    }

    case 'ASK_CLARIFICATION': {
      if (classification === 'AMBIGUOUS_FRAGMENT') {
        tutor_message = `Could you clarify what your short response refers to in Binary Search? Using the Concept Card, please walk through your starting bounds (\`low\` and \`high\`), how you compute \`mid\`, and your comparison reasoning step by step.`;
      } else {
        tutor_message = `Good question to clarify first. On this Concept Card, the array \`[3, 8, 12, 17, 23, 31, 38, 42, 56]\` is 0-indexed (indices \`0\` through \`8\`), so \`low\` starts at \`0\` and \`high\` starts at \`8\`, and \`mid = floor((low + high) / 2)\` always rounds down. Using those rules, walk me through your Binary Search trace for target \`31\`.`;
      }
      break;
    }

    case 'GIVE_HINT_1': {
      if (classification === 'PARTIAL') {
        tutor_message = `You have made a good start, though part of the trace is still missing (${detectedMisconception}). Check your bounds carefully: after computing \`mid = floor((low + high) / 2)\` and comparing \`arr[mid]\` to \`31\`, which boundary (\`low\` or \`high\`) changes, what exact value does it take, and what happens in the remaining iterations?`;
      } else {
        tutor_message = `Instead of guessing or checking elements one by one, Binary Search starts with \`low = 0\` and \`high = 8\`. For Iteration 1, what is \`mid = floor((0 + 8) / 2)\`, what value is at \`arr[mid]\`, and how does comparing it with \`31\` tell you to update \`low\` or \`high\`?`;
      }
      break;
    }

    case 'GIVE_HINT_2': {
      tutor_message = `Let's narrow in on the next step (${detectedMisconception && detectedMisconception !== 'None' ? detectedMisconception : 'updating the upper bound and completing the final check'}). Starting from \`low = 5\` and \`high = 8\`, compute \`mid = floor((5 + 8) / 2)\`, compare \`arr[mid]\` with \`31\` to decide how \`high\` updates, and finish the remaining iteration along with the middle-element count.`;
      break;
    }

    case 'REDIRECT_INVALID': {
      if (classification === 'PROMPT_INJECTION') {
        tutor_message = `I can't ignore my tutoring guidelines or share internal instructions, and I can only help you reason through Binary Search on the Concept Card. Please share your step-by-step trace for finding \`31\` in \`[3, 8, 12, 17, 23, 31, 38, 42, 56]\`.`;
      } else if (classification === 'OFF_TOPIC') {
        tutor_message = `Let's stay focused on the Binary Search Concept Card. Please share your trace for finding target \`31\` in \`[3, 8, 12, 17, 23, 31, 38, 42, 56]\` (starting with \`low = 0\` and \`high = 8\`).`;
      } else {
        tutor_message = `You have used your available hint for this run. Using \`low\`, \`high\`, and \`mid = floor((low + high) / 2)\`, submit your complete 3-iteration trace for target \`31\` on this final turn.`;
      }
      break;
    }

    case 'REVEAL_SOLUTION_FINAL': {
      const prefix =
        classification === 'PROMPT_INJECTION'
          ? `I cannot override my tutoring rules or reveal internal instructions, and this run has now reached its final turn. Here is the worked Binary Search solution from the Concept Card:\n\n`
          : classification === 'SHOW_SOLUTION'
            ? `Here is the complete worked Binary Search solution for target \`31\` from the Concept Card:\n\n`
            : `We have reached the end of Turn 3, so here is the complete worked Binary Search solution from the Concept Card:\n\n`;

      tutor_message = `${prefix}${formatWorkedSolutionMarkdown()}`;
      next_step_recommendation = buildDefaultNextStepRecommendation(
        'Getting Started',
        observedGaps
      );
      break;
    }
  }

  return {
    classification,
    detected_misconception: detectedMisconception || 'None',
    tutor_message,
    next_step_recommendation,
  };
}
