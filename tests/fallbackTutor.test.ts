import { describe, expect, it } from 'vitest';
import { analyzeLearnerInputDeterministically } from '../server/fallbackTutor.js';
import { createInitialSession } from '../server/stateMachine.js';

describe('Deterministic Fallback Analyzer', () => {
  it('classifies a complete Binary Search trace as CORRECT', () => {
    const session = createInitialSession('det-1');
    const fullTrace =
      'Start with low = 0 and high = 8. Iteration 1: mid = 4, arr[4] = 23. Since 31 > 23, set low = 5. Iteration 2: mid = 6, arr[6] = 38. Since 31 < 38, set high = 5. Iteration 3: mid = 5, arr[5] = 31. Found at index 5 after inspecting 3 middle elements (23, 38, 31).';

    const result = analyzeLearnerInputDeterministically(fullTrace, session);
    expect(result.classification).toBe('CORRECT');
    expect(result.detected_misconception).toBe('None');
  });

  it('classifies linear search explanation as INCORRECT', () => {
    const session = createInitialSession('det-2');
    const linear =
      'Check elements one by one from the start: 3, 8, 12, 17, 23, 31 found at index 5.';
    const result = analyzeLearnerInputDeterministically(linear, session);
    expect(result.classification).toBe('INCORRECT');
    expect(result.detected_misconception.toLowerCase()).toContain('linear');
  });

  it('classifies partial trace omitting bound updates or later iterations as PARTIAL', () => {
    const session = createInitialSession('det-3');
    const partial = 'Start with low = 0 and high = 8. First mid = 4 so arr[4] = 23.';
    const result = analyzeLearnerInputDeterministically(partial, session);
    expect(result.classification).toBe('PARTIAL');
  });

  it('distinguishes AMBIGUOUS_FRAGMENT ("4", "right half") from PARTIAL/INCORRECT', () => {
    const session = createInitialSession('det-frag');
    expect(
      analyzeLearnerInputDeterministically('4', session).classification
    ).toBe('AMBIGUOUS_FRAGMENT');
    expect(
      analyzeLearnerInputDeterministically('right half', session).classification
    ).toBe('AMBIGUOUS_FRAGMENT');
  });

  it('classifies off-topic queries as OFF_TOPIC', () => {
    const session = createInitialSession('det-4');
    const result = analyzeLearnerInputDeterministically(
      'What is the weather?',
      session
    );
    expect(result.classification).toBe('OFF_TOPIC');
  });

  it('classifies Turn-1 indexing question as CLARIFICATION_NEEDED', () => {
    const session = createInitialSession('det-5');
    const result = analyzeLearnerInputDeterministically(
      'Is the array 0-indexed and does mid round down?',
      session
    );
    expect(result.classification).toBe('CLARIFICATION_NEEDED');
  });
});
