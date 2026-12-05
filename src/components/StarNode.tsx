import { memo } from 'react';
import { RpgTooltip } from './RpgTooltip';

const ARC_PADDING_TOP = [22, 12, 5, 1, 0, 1, 5, 12, 22] as const;

interface StarNodeProps {
  idx: number;
  val: number;
  isFrozen: boolean;
  isSelected: boolean;
  isAwakened: boolean;
  isHintGuide: boolean;
  isRekindling: boolean;
  isLow: boolean;
  isHigh: boolean;
  onHoverStar: () => void;
  onSelectStar: (idx: number) => void;
}

/**
 * Single responsive star node inside the 9-star constellation.
 * Preserves burning, frozen, awakened, reticle, and hint states with ARIA support.
 */
export const StarNode = memo(function StarNode({
  idx,
  val,
  isFrozen,
  isSelected,
  isAwakened,
  isHintGuide,
  isRekindling,
  isLow,
  isHigh,
  onHoverStar,
  onSelectStar,
}: StarNodeProps) {
  const starStateClass = isFrozen
    ? 'pointer-events-none scale-90 cursor-default opacity-60'
    : isAwakened
      ? 'scale-105 bg-[#34D399]/15 shadow-[0_0_24px_rgba(52,211,153,0.65)]'
      : isHintGuide
        ? 'animate-guide-halo cursor-pointer ring-2 ring-[#38BDF8]'
        : isSelected
          ? 'scale-105 bg-[#F59E0B]/15 shadow-[0_0_22px_rgba(244,216,154,0.75)]'
          : isRekindling
            ? 'animate-rekindle cursor-pointer'
            : 'animate-burning cursor-pointer hover:scale-105';

  return (
    <div
      style={{ paddingTop: `${ARC_PADDING_TOP[idx]}px` }}
      className="relative flex min-w-0 flex-col items-center transition-all duration-500"
    >
      {isHintGuide && (
        <span
          data-testid="hint-check-me-tag"
          className="animate-bounce pointer-events-none absolute -top-5 z-20 whitespace-nowrap rounded-full border border-[#38BDF8] bg-[#0B1F38] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#F4D89A] shadow-[0_0_12px_rgba(56,189,248,0.65)]"
        >
          ✨ Check Me!
        </span>
      )}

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
            aria-pressed={isSelected}
            onMouseEnter={() => {
              if (!isFrozen) onHoverStar();
            }}
            onClick={() => onSelectStar(idx)}
            aria-label={
              isFrozen
                ? `Frozen star index ${idx}, value ${val}`
                : `Burning star index ${idx}, value ${val}`
            }
            className={`relative flex h-11 w-11 items-center justify-center rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D89A] sm:h-14 sm:w-14 md:h-[68px] md:w-[68px] lg:h-20 lg:w-20 ${starStateClass}`}
          >
            <svg viewBox="0 0 84 84" aria-hidden="true" className="h-full w-full">
              <path
                d="M42 3 L50 32 L81 42 L50 52 L42 81 L34 52 L3 42 L34 32 Z"
                fill={isFrozen ? '#1E293B' : isAwakened ? '#34D399' : isSelected ? '#FBBF24' : '#261F18'}
                stroke={isFrozen ? '#80C9D4' : isAwakened ? '#A7F3D0' : isSelected ? '#FDE68A' : '#F4D89A'}
                strokeOpacity={isFrozen ? 0.55 : 1}
                strokeWidth="2"
              />
              {isFrozen && (
                <g stroke="#80C9D4" strokeOpacity="0.45" strokeWidth="1.2">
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
});
