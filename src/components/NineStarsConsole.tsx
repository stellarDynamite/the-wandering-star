import type { RunStatus } from '../types';
import { RpgTooltip } from './RpgTooltip';

export const STAR_VALUES = [3, 8, 12, 17, 23, 31, 38, 42, 56] as const;

const ARC_PADDING_TOP = [22, 12, 5, 1, 0, 1, 5, 12, 22];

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

export function NineStarsConsole({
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
  const selectedVal = selectedIdx !== null ? STAR_VALUES[selectedIdx] : null;

  return (
    <section
      aria-label="9 Stars Sky Console"
      className="w-full border border-[#E8C574]/35 bg-gradient-to-b from-[#0C1229]/95 via-[#101836]/95 to-[#161F44]/95 p-3 shadow-[0_8px_32px_rgba(0,0,0,0.5)] sm:p-4"
    >
      {/* Problem Header & Burning/Frozen Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8C574]/20 pb-2.5">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="border border-[#E8C574] bg-[#2B2210] px-2.5 py-0.5 font-cinzel text-xs font-bold text-[#E8C574]">
            Target Star: 31
          </span>
          <code className="font-mono text-xs font-bold text-[#F5EFE0]">
            [3, 8, 12, 17, 23, 31, 38, 42, 56]
          </code>
          <span className="font-mono text-[11px] text-[#A9A3D8]">
            (indices 0..8)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="font-mono text-[11px] font-bold text-[#F4D89A]">
            🔥 Active
          </span>
          <span className="font-mono text-[11px] font-bold text-[#80C9D4]">
            ❄️ Frozen
          </span>
          <span className="font-mono text-xs font-bold text-[#38BDF8]">
            LOW = {lowIdx}
          </span>
          <span className="font-mono text-xs font-bold text-[#F472B6]">
            HIGH = {highIdx}
          </span>
          <button
            type="button"
            onClick={onResetStars}
            className="border border-[#E8C574]/45 bg-[#121A3A] px-2.5 py-1 text-xs font-bold text-[#E8C574] transition hover:border-[#E8C574] hover:bg-[#1A2652]"
          >
            ↺ Reset Stars
          </button>
        </div>
      </div>

      {/* Responsive 9-Star Constellation (Fits Side-by-Side at 80%–150% Zoom) */}
      <div className="relative w-full py-3 sm:py-4">
        <div className="relative w-full">
          <svg
            viewBox="0 0 900 120"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-7 h-20 w-full sm:top-8 sm:h-24"
          >
            {STAR_VALUES.slice(0, -1).map((_, i) => {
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
            {STAR_VALUES.map((val, idx) => {
              const isFrozen = idx < lowIdx || idx > highIdx;
              const isSelected = selectedIdx === idx;
              const isAwakened = awakenedIdx === idx || (isEnded && idx === 5);
              const isHintGuide = hintHighlightIdx === idx && !isFrozen;
              const isRekindling = rekindledIndices.includes(idx) && !isFrozen;
              const isLow = idx === lowIdx;
              const isHigh = idx === highIdx;

              return (
                <div
                  key={idx}
                  style={{ paddingTop: `${ARC_PADDING_TOP[idx]}px` }}
                  className="relative flex min-w-0 flex-col items-center transition-all duration-500"
                >
                  {/* Floating "✨ Check Me!" Guiding Tag when Hint Active */}
                  {isHintGuide && (
                    <span
                      data-testid="hint-check-me-tag"
                      className="animate-bounce pointer-events-none absolute -top-5 z-20 whitespace-nowrap rounded-full border border-[#38BDF8] bg-[#0B1F38] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#F4D89A] shadow-[0_0_12px_rgba(56,189,248,0.65)]"
                    >
                      ✨ Check Me!
                    </span>
                  )}

                  {/* Index Pill ABOVE Star */}
                  <span
                    className={`mb-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold transition-all sm:px-2.5 sm:text-[11px] ${
                      isSelected || isAwakened
                        ? 'border-[#F4D89A] bg-[#2D2412] text-[#F4D89A]'
                        : isFrozen
                          ? 'border-[#80C9D4]/30 bg-[#1E293B]/60 text-[#80C9D4]/55'
                          : 'border-[#F4D89A]/45 bg-[#0B1124] text-[#F4D89A]'
                    }`}
                  >
                    {idx}
                  </span>

                  {/* Fluid Responsive Star Node (Scales Cleanly from 44px to 80px) */}
                  <RpgTooltip
                    text={
                      isFrozen
                        ? 'Eliminated from search range — click Rekindle to thaw'
                        : `Click to inspect Star [${idx}] (Value: ${val}) as midpoint`
                    }
                    position="top"
                    align={idx <= 1 ? 'left' : idx >= 7 ? 'right' : 'center'}
                  >
                    <div className="relative flex items-center justify-center">
                      {isSelected && (
                        <svg
                          viewBox="0 0 96 96"
                          aria-hidden="true"
                          className="animate-reticle pointer-events-none absolute -inset-1.5 h-[calc(100%+12px)] w-[calc(100%+12px)]"
                        >
                          <circle
                            cx="48"
                            cy="48"
                            r="44"
                            fill="none"
                            stroke="#F59E0B"
                            strokeWidth="2.2"
                            strokeDasharray="10 6"
                          />
                        </svg>
                      )}

                      <button
                        type="button"
                        disabled={isFrozen}
                        onMouseEnter={() => {
                          if (!isFrozen) onHoverStar();
                        }}
                        onClick={() => onSelectStar(idx)}
                        aria-label={
                          isFrozen
                            ? `Frozen star index ${idx}, value ${val}`
                            : `Burning star index ${idx}, value ${val}`
                        }
                        className={`relative flex h-11 w-11 items-center justify-center rounded-full transition-all duration-300 sm:h-14 sm:w-14 md:h-[68px] md:w-[68px] lg:h-20 lg:w-20 ${
                          isFrozen
                            ? 'pointer-events-none scale-90 cursor-default opacity-60'
                            : isAwakened
                              ? 'scale-105 bg-[#34D399]/15 shadow-[0_0_24px_rgba(52,211,153,0.65)]'
                              : isHintGuide
                                ? 'animate-guide-halo cursor-pointer ring-2 ring-[#38BDF8]'
                                : isSelected
                                  ? 'scale-105 bg-[#F59E0B]/15 shadow-[0_0_22px_rgba(244,216,154,0.75)]'
                                  : isRekindling
                                    ? 'animate-rekindle cursor-pointer'
                                    : 'animate-burning cursor-pointer hover:scale-105'
                        }`}
                      >
                        <svg
                          viewBox="0 0 84 84"
                          aria-hidden="true"
                          className="h-full w-full"
                        >
                          <path
                            d="M42 3 L50 32 L81 42 L50 52 L42 81 L34 52 L3 42 L34 32 Z"
                            fill={
                              isFrozen
                                ? '#1E293B'
                                : isAwakened
                                  ? '#34D399'
                                  : isSelected
                                    ? '#FBBF24'
                                    : '#261F18'
                            }
                            stroke={
                              isFrozen
                                ? '#80C9D4'
                                : isAwakened
                                  ? '#A7F3D0'
                                  : isSelected
                                    ? '#FDE68A'
                                    : '#F4D89A'
                            }
                            strokeOpacity={isFrozen ? 0.55 : 1}
                            strokeWidth="2"
                          />

                          {isFrozen && (
                            <g
                              stroke="#80C9D4"
                              strokeOpacity="0.45"
                              strokeWidth="1.2"
                            >
                              <line x1="20" y1="20" x2="64" y2="64" />
                              <line x1="64" y1="20" x2="20" y2="64" />
                              <polygon
                                points="42,14 54,42 42,70 30,42"
                                fill="rgba(128, 201, 212, 0.14)"
                                stroke="#80C9D4"
                                strokeOpacity="0.4"
                              />
                            </g>
                          )}
                        </svg>

                        {/* Solid Dark-Indigo / Frosted Circular Core */}
                        <span
                          className={`absolute rounded-full border px-1.5 py-0.5 font-mono text-xs font-bold shadow-[0_0_10px_rgba(11,17,36,0.9)] sm:px-2 sm:text-sm md:text-base ${
                            isFrozen
                              ? 'border-[#80C9D4]/45 bg-[#1E293B]/95 text-[#80C9D4]/75'
                              : isAwakened
                                ? 'border-[#34D399] bg-[#0B1124]/95 text-[#A7F3D0]'
                                : isSelected
                                  ? 'border-[#FBBF24] bg-[#0B1124]/95 text-[#FDE68A]'
                                  : 'border-[#F4D89A]/80 bg-[#0B1124]/95 text-[#F4EBD8]'
                          }`}
                        >
                          {val}
                        </span>
                      </button>
                    </div>
                  </RpgTooltip>

                  {/* LOW / HIGH Boundary Markers */}
                  <div className="mt-1.5 flex min-h-[20px] flex-wrap items-center justify-center gap-0.5 transition-all duration-300">
                    {isLow && (
                      <span className="border border-[#38BDF8] bg-[#0B253D] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#38BDF8] sm:text-[10px]">
                        LOW
                      </span>
                    )}
                    {isHigh && (
                      <span className="border border-[#F472B6] bg-[#301533] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#F472B6] sm:text-[10px]">
                        HIGH
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Step 2: Choice Buttons Below Stars */}
      <div className="flex min-h-[44px] flex-wrap items-center justify-center gap-2 border-t border-[#E8C574]/20 pt-2.5 sm:gap-3">
        {selectedIdx !== null && selectedVal !== null && !isEnded ? (
          <>
            <span className="font-mono text-xs font-bold text-[#FBBF24]">
              Selected Star [{selectedIdx}] = {selectedVal} vs Target 31
            </span>

            {selectedIdx === 5 ? (
              <button
                type="button"
                onClick={onAwakenTarget}
                className="border-2 border-[#34D399] bg-[#0B2E26] px-4 py-1.5 font-cinzel text-xs font-extrabold text-[#A7F3D0] shadow-[0_0_18px_rgba(52,211,153,0.4)] transition hover:bg-[#114237]"
              >
                🌟 Awaken Star 31!
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onDimLeft}
                  className="border border-[#38BDF8] bg-[#0E243B] px-3.5 py-1.5 text-xs font-bold text-[#38BDF8] transition hover:bg-[#163657]"
                >
                  ▶ 31 is Higher — Freeze Left Stars ({lowIdx}..{selectedIdx})
                </button>

                <button
                  type="button"
                  onClick={onDimRight}
                  className="border border-[#F472B6] bg-[#2E1633] px-3.5 py-1.5 text-xs font-bold text-[#F472B6] transition hover:bg-[#411F48]"
                >
                  ◀ 31 is Lower — Freeze Right Stars ({selectedIdx}..{highIdx})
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

      {/* Live Pedagogical Astral Calculation Card */}
      {lastCalculation && (
        <div
          data-testid="astral-calculation-card"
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
}
