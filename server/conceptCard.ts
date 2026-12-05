import type { WorkedStep } from './types.js';

export const CONCEPT_CARD = {
  title: 'Binary Search on a Sorted Array',
  array: [3, 8, 12, 17, 23, 31, 38, 42, 56] as const,
  target: 31,
  targetIndex: 5,
  middleElementsInspected: [23, 38, 31] as const,
  absentExtensionTarget: 25,
  algorithmSteps: [
    'Initialize low = 0 and high = length - 1 (which is 8).',
    'Compute mid = floor((low + high) / 2).',
    'Compare arr[mid] with target: if equal, target is found at mid.',
    'If arr[mid] < target, discard left half by setting low = mid + 1.',
    'If arr[mid] > target, discard right half by setting high = mid - 1.',
    'Repeat steps 2–5 while low <= high.',
  ] as const,
  requiredExplanationPoints: [
    'Initial bounds: low = 0 and high = 8.',
    'Iteration 1: mid = 4 (arr[4] = 23), 31 > 23 so set low = 5.',
    'Iteration 2: mid = 6 (arr[6] = 38), 31 < 38 so set high = 5.',
    'Iteration 3: mid = 5 (arr[5] = 31), target matches at index 5.',
    'Final result: found at index 5 after inspecting 3 middle elements (23, 38, 31).',
  ] as const,
  workedSolution: [
    {
      iteration: 1,
      low: 0,
      high: 8,
      mid: 4,
      arrMid: 23,
      comparison: '31 > 23 (arr[4] < target)',
      update: 'Set low = mid + 1 = 5 (high remains 8)',
    },
    {
      iteration: 2,
      low: 5,
      high: 8,
      mid: 6,
      arrMid: 38,
      comparison: '31 < 38 (arr[6] > target)',
      update: 'Set high = mid - 1 = 5 (low remains 5)',
    },
    {
      iteration: 3,
      low: 5,
      high: 5,
      mid: 5,
      arrMid: 31,
      comparison: '31 == 31 (arr[5] == target)',
      update: 'Target found at index 5 (stop)',
    },
  ] satisfies WorkedStep[],
  finalResultText:
    'Target 31 is found at index 5 after inspecting 3 middle elements: 23 (index 4), 38 (index 6), and 31 (index 5).',
} as const;

export function formatWorkedSolutionMarkdown(): string {
  const lines = CONCEPT_CARD.workedSolution.map(
    (s) =>
      `- **Iteration ${s.iteration}**: \`low = ${s.low}\`, \`high = ${s.high}\` → \`mid = ${s.mid}\`, \`arr[${s.mid}] = ${s.arrMid}\`. ${s.comparison} → ${s.update}.`
  );
  lines.push(`- **Final Result**: ${CONCEPT_CARD.finalResultText}`);
  return lines.join('\n');
}
