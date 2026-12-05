import { memo } from 'react';
import { STAR_FREQUENCIES, TARGET_FREQUENCY, TARGET_INDEX } from '../../shared/constants';
import type { RunSummary, UnderstandingLabel, WorkedStep } from '../types';
import { LyraPortrait } from './LyraPortrait';

interface UnderstandingSummaryCardProps {
  summary: RunSummary;
  starAwakened: boolean;
  onNewRun: () => void;
}

const REFERENCE_TRACE: WorkedStep[] = [
  {
    iteration: 1,
    low: 0,
    high: STAR_FREQUENCIES.length - 1,
    mid: 4,
    arrMid: STAR_FREQUENCIES[4],
    comparison: `${TARGET_FREQUENCY} > ${STAR_FREQUENCIES[4]}`,
    update: 'low = 5',
  },
  {
    iteration: 2,
    low: 5,
    high: STAR_FREQUENCIES.length - 1,
    mid: 6,
    arrMid: STAR_FREQUENCIES[6],
    comparison: `${TARGET_FREQUENCY} < ${STAR_FREQUENCIES[6]}`,
    update: 'high = 5',
  },
  {
    iteration: 3,
    low: TARGET_INDEX,
    high: TARGET_INDEX,
    mid: TARGET_INDEX,
    arrMid: TARGET_FREQUENCY,
    comparison: `${TARGET_FREQUENCY} == ${TARGET_FREQUENCY}`,
    update: `Found at index ${TARGET_INDEX}`,
  },
];

const CELEBRATION_STARDUST = [
  { x: '8%', y: '14%', delay: '0s', size: 6 },
  { x: '22%', y: '8%', delay: '0.7s', size: 4 },
  { x: '76%', y: '10%', delay: '0.4s', size: 5 },
  { x: '91%', y: '18%', delay: '1.1s', size: 6 },
  { x: '86%', y: '72%', delay: '0.9s', size: 4 },
  { x: '14%', y: '78%', delay: '1.4s', size: 5 },
] as const;

function getLabelStyle(label: UnderstandingLabel): string {
  switch (label) {
    case 'Demonstrated Understanding':
      return 'border-[#34D399] bg-[#0B2E26] text-[#34D399]';
    case 'Developing':
      return 'border-[#38BDF8] bg-[#0E2842] text-[#38BDF8]';
    case 'Getting Started':
      return 'border-[#F472B6] bg-[#341835] text-[#F472B6]';
  }
}

/**
 * End-of-run Understanding Summary Card displaying badge, celebration banner,
 * 3-step trace table, rationale, and personalized next-step recommendation.
 */
export const UnderstandingSummaryCard = memo(function UnderstandingSummaryCard({
  summary,
  starAwakened,
  onNewRun,
}: UnderstandingSummaryCardProps) {
  const rows = summary.workedSolution ?? REFERENCE_TRACE;
  const isVictory = starAwakened || summary.understandingLabel !== 'Getting Started';

  return (
    <section
      data-testid="summary-card"
      aria-label="Understanding Summary Card"
      className="relative z-10 overflow-hidden border-2 border-[#F4D89A]/70 bg-[#0D132B]/95 p-5 shadow-[0_0_36px_rgba(244,216,154,0.2)]"
    >
      {isVictory &&
        CELEBRATION_STARDUST.map((dot, i) => (
          <span
            key={i}
            aria-hidden="true"
            style={{
              left: dot.x,
              top: dot.y,
              width: `${dot.size}px`,
              height: `${dot.size}px`,
              animationDelay: dot.delay,
            }}
            className="animate-stardust-float pointer-events-none absolute rounded-full bg-[#F4D89A] shadow-[0_0_10px_#F4D89A]"
          />
        ))}

      <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-[#F4D89A]/25 pb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-cinzel text-sm font-extrabold tracking-wider text-[#F4D89A] sm:text-base">
            STARLIGHT UNDERSTANDING SUMMARY
          </h2>
          <span
            data-testid="understanding-label"
            className={`border px-3 py-0.5 font-cinzel text-xs font-bold ${getLabelStyle(summary.understandingLabel)}`}
          >
            {summary.understandingLabel}
          </span>
          <span className="border border-[#F4D89A] bg-[#2D2412] px-2.5 py-0.5 font-cinzel text-[11px] font-bold text-[#F4D89A]">
            ✦ Starlight Guide
          </span>
        </div>

        <button
          type="button"
          onClick={onNewRun}
          className="border border-[#38BDF8] bg-[#0E243B] px-4 py-1.5 text-xs font-bold text-[#38BDF8] transition hover:bg-[#163657] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          ↻ Start New Run
        </button>
      </div>

      {isVictory && (
        <div className="relative mt-3 flex flex-col items-center gap-3 border border-[#F4D89A]/45 bg-[#121A3A]/90 px-4 py-3 sm:flex-row">
          <LyraPortrait celebrating className="h-14 w-14 shrink-0" />
          <p className="text-center text-xs font-medium leading-relaxed text-[#F4EBD8] sm:text-left sm:text-sm">
            <span className="font-cinzel font-bold text-[#F4D89A]">Lyra beams: </span>
            &ldquo;Yay, Star {TARGET_FREQUENCY} is finally home! Thank you for guiding the starlight, Traveler ✨&rdquo;
          </p>
        </div>
      )}

      <div className="relative mt-3 flex flex-wrap items-center justify-between gap-2 border border-[#38BDF8]/35 bg-[#091526] px-3.5 py-2 text-xs">
        <span className="font-cinzel text-[11px] font-bold text-[#38BDF8]">
          ✦ WHY BINARY SEARCH WON:
        </span>
        <span className="font-mono font-bold text-[#F5EFE0]">
          <span className="text-[#34D399]">3 checks via halving</span> vs.{' '}
          <span className="text-[#F472B6]">6 checks via linear scan</span>
        </span>
      </div>

      <p className="relative mt-3 text-xs leading-relaxed text-[#F5EFE0] sm:text-sm">
        {summary.rationale}
      </p>

      <div className="relative mt-3 overflow-x-auto border border-[#F4D89A]/25 bg-[#070B1A]">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="border-b border-[#F4D89A]/25 bg-[#121A3A] font-cinzel text-[11px] text-[#F4D89A]">
            <tr>
              <th className="px-3 py-2">Step</th>
              <th className="px-3 py-2">low</th>
              <th className="px-3 py-2">high</th>
              <th className="px-3 py-2">mid</th>
              <th className="px-3 py-2">Array[mid]</th>
              <th className="px-3 py-2">Comparison &amp; Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4D89A]/15 font-mono text-[#F5EFE0]">
            {rows.map((row) => (
              <tr key={row.iteration}>
                <td className="px-3 py-1.5 font-bold text-[#A9A3D8]">{row.iteration}</td>
                <td className="px-3 py-1.5 text-[#38BDF8]">{row.low}</td>
                <td className="px-3 py-1.5 text-[#F472B6]">{row.high}</td>
                <td className="px-3 py-1.5 font-bold text-[#F4D89A]">{row.mid}</td>
                <td className="px-3 py-1.5 font-bold">{row.arrMid}</td>
                <td className="px-3 py-1.5 font-sans text-xs">
                  {row.comparison} →{' '}
                  <span className="font-mono font-bold text-[#38BDF8]">{row.update}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="relative mt-3 border-l-2 border-[#F4D89A] bg-[#121A3A] px-3.5 py-2.5">
        <span className="font-cinzel text-[10px] font-bold tracking-wider text-[#F4D89A]">
          RECOMMENDED NEXT STEP
        </span>
        <p className="mt-1 text-xs leading-relaxed text-[#F5EFE0]">
          {summary.nextStepRecommendation}
        </p>
      </div>
    </section>
  );
});
