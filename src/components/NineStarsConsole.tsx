import { memo, useMemo } from 'react';
import { STAR_FREQUENCIES, TARGET_FREQUENCY, TARGET_INDEX } from '../../shared/constants';
import type { RunStatus } from '../types';
import { StarNode } from './StarNode';

export { STAR_FREQUENCIES as STAR_VALUES };

const ARC_PADDING_TOP = [22, 12, 5, 1, 0, 1, 5, 12, 22] as const;

interface NineStarsConsoleProps {
  lowIdx: number;
  highIdx: number;
  selectedIdx: number | null;
  awakenedIdx: number | null;
  hintHighlightIdx: number | null;
  rekindledIndices: number[];
  lastCalculation: string | null;
  status: RunStatus;
  onHoverStar: () => void;
  onSelectStar: (idx: number) => void;
  onDimLeft: () => void;
  onDimRight: () => void;
  onAwakenTarget: () => void;
  onResetStars: () => void;
}

/**
 * Interactive 9-star constellation observatory tracking active search boundaries (LOW..HIGH).
 */
export const NineStarsConsole = memo(function NineStarsConsole({
  lowIdx,
  highIdx,
  selectedIdx,
  awakenedIdx,
  hintHighlightIdx,
  rekindledIndices,
  lastCalculation,
  status,
  onHoverStar,
  onSelectStar,
  onDimLeft,
  onDimRight,
  onAwakenTarget,
  onResetStars,
}: NineStarsConsoleProps) {
  const isEnded = status === 'ENDED';
  const selectedVal = selectedIdx !== null ? STAR_FREQUENCIES[selectedIdx] : null;
  const arrayPreview = useMemo(() => `[${STAR_FREQUENCIES.join(', ')}]`, []);
  const rekindledSet = useMemo(() => new Set(rekindledIndices), [rekindledIndices]);

  return (
    <section
      aria-label="9 Stars Sky Console"
      className="w-full border border-[#E8C574]/35 bg-gradient-to-b from-[#0C1229]/95 via-[#101836]/95 to-[#161F44]/95 p-3 shadow-[0_8px_32px_rgba(0,0,0,0.5)] sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8C574]/20 pb-2.5">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="border border-[#E8C574] bg-[#2B2210] px-2.5 py-0.5 font-cinzel text-xs font-bold text-[#E8C574]">
            Target Star: {TARGET_FREQUENCY}
          </span>
          <code className="font-mono text-xs font-bold text-[#F5EFE0]">{arrayPreview}</code>
          <span className="font-mono text-[11px] text-[#A9A3D8]">
            (indices 0..{STAR_FREQUENCIES.length - 1})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="font-mono text-[11px] font-bold text-[#F4D89A]">🔥 Active</span>
          <span className="font-mono text-[11px] font-bold text-[#80C9D4]">❄️ Frozen</span>
          <span className="font-mono text-xs font-bold text-[#38BDF8]">LOW = {lowIdx}</span>
          <span className="font-mono text-xs font-bold text-[#F472B6]">HIGH = {highIdx}</span>
          <button
            type="button"
            onClick={onResetStars}
            className="border border-[#E8C574]/45 bg-[#121A3A] px-2.5 py-1 text-xs font-bold text-[#E8C574] transition hover:border-[#E8C574] hover:bg-[#1A2652] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D89A]"
          >
            ↺ Reset Stars
          </button>
        </div>
      </div>

      <div className="relative w-full py-3 sm:py-4">
        <div className="relative w-full">
          <svg
            viewBox="0 0 900 120"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-7 h-20 w-full sm:top-8 sm:h-24"
          >
            {STAR_FREQUENCIES.slice(0, -1).map((_, i) => {
              const x1 = i * 100 + 50;
              const y1 = ARC_PADDING_TOP[i] + 34;
              const x2 = (i + 1) * 100 + 50;
              const y2 = ARC_PADDING_TOP[i + 1] + 34;
              const active = i >= lowIdx && i + 1 <= highIdx && lowIdx <= highIdx;
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={active ? '#F4D89A' : '#80C9D4'}
                  strokeWidth={active ? '1.8' : '0.9'}
                  strokeOpacity={active ? '0.68' : '0.22'}
                  strokeDasharray={active ? 'none' : '4 6'}
                  className="transition-all duration-500"
                />
              );
            })}
          </svg>

          <div className="relative grid w-full grid-cols-9 gap-1 sm:gap-2 md:gap-3">
            {STAR_FREQUENCIES.map((val, idx) => {
              const isFrozen = idx < lowIdx || idx > highIdx;
              return (
                <StarNode
                  key={idx}
                  idx={idx}
                  val={val}
                  isFrozen={isFrozen}
                  isSelected={selectedIdx === idx}
                  isAwakened={awakenedIdx === idx || (isEnded && idx === TARGET_INDEX)}
                  isHintGuide={hintHighlightIdx === idx && !isFrozen}
                  isRekindling={rekindledSet.has(idx) && !isFrozen}
                  isLow={idx === lowIdx}
                  isHigh={idx === highIdx}
                  onHoverStar={onHoverStar}
                  onSelectStar={onSelectStar}
                />
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex min-h-[44px] flex-wrap items-center justify-center gap-2 border-t border-[#E8C574]/20 pt-2.5 sm:gap-3">
        {selectedIdx !== null && selectedVal !== null && !isEnded ? (
          <>
            <span className="font-mono text-xs font-bold text-[#FBBF24]">
              Selected Star [{selectedIdx}] = {selectedVal} vs Target {TARGET_FREQUENCY}
            </span>

            {selectedIdx === TARGET_INDEX ? (
              <button
                type="button"
                onClick={onAwakenTarget}
                className="border-2 border-[#34D399] bg-[#0B2E26] px-4 py-1.5 font-cinzel text-xs font-extrabold text-[#A7F3D0] shadow-[0_0_18px_rgba(52,211,153,0.4)] transition hover:bg-[#114237] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]"
              >
                🌟 Awaken Star {TARGET_FREQUENCY}!
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onDimLeft}
                  className="border border-[#38BDF8] bg-[#0E243B] px-3.5 py-1.5 text-xs font-bold text-[#38BDF8] transition hover:bg-[#163657] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  ▶ {TARGET_FREQUENCY} is Higher — Freeze Left Stars ({lowIdx}..{selectedIdx})
                </button>

                <button
                  type="button"
                  onClick={onDimRight}
                  className="border border-[#F472B6] bg-[#2E1633] px-3.5 py-1.5 text-xs font-bold text-[#F472B6] transition hover:bg-[#411F48] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
                >
                  ◀ {TARGET_FREQUENCY} is Lower — Freeze Right Stars ({selectedIdx}..{highIdx})
                </button>
              </div>
            )}
          </>
        ) : (
          <p className="text-center text-xs text-[#A9A3D8]">
            {isEnded
              ? 'Run complete! Review your Understanding Summary below or click Start New Run.'
              : 'Step 1: Click any burning golden star above to lock your amber reticle and inspect its frequency.'}
          </p>
        )}
      </div>

      {lastCalculation && (
        <div
          data-testid="astral-calculation-card"
          aria-live="polite"
          className="mt-2.5 border-l-4 border-[#E8C574] bg-[#0B1124]/95 px-3.5 py-2 text-xs leading-relaxed text-[#F4EBD8]"
        >
          <span className="font-cinzel text-[11px] font-bold tracking-wider text-[#E8C574]">
            ✦ ASTRAL CALCULATION:{' '}
          </span>
          <span className="font-medium">{lastCalculation}</span>
        </div>
      )}
    </section>
  );
});
