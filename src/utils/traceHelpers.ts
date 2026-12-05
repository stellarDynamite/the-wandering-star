import { MAX_INPUT_LENGTH, STAR_FREQUENCIES, TARGET_FREQUENCY } from '../../shared/constants';
import type { SessionState, TurnTraceStep } from '../types';

export const INITIAL_SESSION: SessionState = {
  sessionId: 'stateless',
  turnCount: 0,
  hintCount: 0,
  clarificationUsed: false,
  status: 'ACTIVE',
  messages: [],
  summary: null,
  observedGaps: [],
};

/**
 * Format only the player's actually recorded star steps under MAX_INPUT_LENGTH
 * without inventing or auto-completing missing steps.
 */
export function buildExplanationFromSteps(steps: TurnTraceStep[]): string {
  if (steps.length === 0) return '';
  const parts: string[] = [`Init low = 0, high = ${STAR_FREQUENCIES.length - 1}.`];

  for (const s of steps) {
    if (s.direction === 'AWAKEN') {
      const checked = steps.map((x) => x.value).join(', ');
      parts.push(
        `Iter ${s.iteration}: low = ${s.low}, high = ${s.high} -> mid = ${s.mid}, arr[${s.mid}] = ${s.value}. Found at index ${s.mid} (${checked}).`
      );
    } else if (s.direction === 'HIGHER') {
      parts.push(
        `Iter ${s.iteration}: low = ${s.low}, high = ${s.high} -> mid = ${s.mid}, arr[${s.mid}] = ${s.value}, ${TARGET_FREQUENCY} > ${s.value} -> low = ${s.nextLow}.`
      );
    } else {
      parts.push(
        `Iter ${s.iteration}: low = ${s.low}, high = ${s.high} -> mid = ${s.mid}, arr[${s.mid}] = ${s.value}, ${TARGET_FREQUENCY} < ${s.value} -> high = ${s.nextHigh}.`
      );
    }
  }

  return parts.join(' ').slice(0, MAX_INPUT_LENGTH);
}

/**
 * Create a recorded Binary Search trace step and live Astral Calculation caption
 * for HIGHER, LOWER, or AWAKEN moves.
 */
export function createStarMoveStep(params: {
  iteration: number;
  lowIdx: number;
  highIdx: number;
  selectedIdx: number;
  direction: 'HIGHER' | 'LOWER' | 'AWAKEN';
}): {
  step: TurnTraceStep;
  calcText: string;
  nextLow: number;
  nextHigh: number;
} {
  const { iteration, lowIdx, highIdx, selectedIdx, direction } = params;
  const value = STAR_FREQUENCIES[selectedIdx];
  const exactMid = Math.floor((lowIdx + highIdx) / 2);

  if (direction === 'AWAKEN') {
    return {
      nextLow: lowIdx,
      nextHigh: highIdx,
      calcText: `Midpoint Check: floor((${lowIdx} + ${highIdx}) / 2) = ${exactMid} → Star[${selectedIdx}] is ${TARGET_FREQUENCY}! Target matched at index ${selectedIdx} after ${iteration} ${iteration === 1 ? 'check' : 'checks'}.`,
      step: {
        iteration,
        low: lowIdx,
        high: highIdx,
        mid: selectedIdx,
        value,
        direction,
        nextLow: lowIdx,
        nextHigh: highIdx,
        label: `Step ${iteration}: Awakened [${selectedIdx}]=${value} → Star ${TARGET_FREQUENCY} Found!`,
      },
    };
  }

  const isHigher = direction === 'HIGHER';
  const nextLow = isHigher ? selectedIdx + 1 : lowIdx;
  const nextHigh = isHigher ? highIdx : selectedIdx - 1;
  const comparisonOp = isHigher ? '>' : '<';
  const sideLabel = isHigher ? 'left' : 'right';
  const boundUpdate = isHigher ? `low = ${nextLow}` : `high = ${nextHigh}`;
  const frozenRange = isHigher ? `${lowIdx}–${selectedIdx}` : `${selectedIdx}–${highIdx}`;

  const calcText =
    selectedIdx === exactMid
      ? `Midpoint Check: floor((${lowIdx} + ${highIdx}) / 2) = ${selectedIdx} → Star[${selectedIdx}] is ${value}. Since ${TARGET_FREQUENCY} ${comparisonOp} ${value}, we froze the entire ${sideLabel} half (indices ${frozenRange}) in 1 step and updated ${boundUpdate}!`
      : `Checked Star[${selectedIdx}] = ${value} (note: exact midpoint is floor((${lowIdx} + ${highIdx}) / 2) = ${exactMid}). Since ${TARGET_FREQUENCY} ${comparisonOp} ${value}, we froze indices ${frozenRange} and updated ${boundUpdate}.`;

  return {
    nextLow,
    nextHigh,
    calcText,
    step: {
      iteration,
      low: lowIdx,
      high: highIdx,
      mid: selectedIdx,
      value,
      direction,
      nextLow,
      nextHigh,
      label: `Step ${iteration}: Checked [${selectedIdx}]=${value} → ${isHigher ? 'Higher' : 'Lower'} → Range [${nextLow}..${nextHigh}]`,
    },
  };
}
