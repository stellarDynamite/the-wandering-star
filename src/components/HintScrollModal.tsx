import { useEffect } from 'react';
import { LyraPortrait } from './LyraPortrait';

export interface ActiveHintScroll {
  hintNumber: number;
  maxHints: number;
  message: string;
}

interface HintScrollModalProps {
  hint: ActiveHintScroll | null;
  onDismiss: () => void;
}

function InlineFormatted({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={idx}
              className="mx-0.5 border border-[#F4D89A]/40 bg-[#070B1A] px-1.5 py-0.5 font-mono text-xs font-bold text-[#F4D89A]"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={idx} className="font-bold text-[#F4D89A]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}

/**
 * Compact translucent RPG Clue card floating cleanly above the console
 * so the highlighted midpoint star remains visible and clickable underneath.
 */
export function HintScrollModal({ hint, onDismiss }: HintScrollModalProps) {
  useEffect(() => {
    if (!hint) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onDismiss();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hint, onDismiss]);

  if (!hint) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-40 flex justify-center px-4 sm:top-20">
      <div
        role="dialog"
        aria-label={`Lyra's Clue (Hint ${hint.hintNumber}/${hint.maxHints})`}
        data-testid="hint-scroll-modal"
        className="animate-tooltip-pop pointer-events-auto relative w-full max-w-lg border border-[#38BDF8]/70 bg-[#0B1229]/92 p-3.5 text-[#F5EFE0] shadow-[0_12px_36px_rgba(0,0,0,0.75),0_0_24px_rgba(56,189,248,0.28)] backdrop-blur-md sm:p-4"
      >
        <div className="flex items-start gap-3">
          <LyraPortrait className="h-12 w-12 shrink-0 sm:h-14 sm:w-14" />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-cinzel text-xs font-extrabold tracking-wider text-[#F4D89A]">
                ✦ Lyra&apos;s Clue (Hint {hint.hintNumber}/{hint.maxHints})
              </h2>

              <button
                type="button"
                onClick={onDismiss}
                className="border border-[#F4D89A] bg-gradient-to-r from-[#2D2412] to-[#4A3B1B] px-3 py-0.5 font-cinzel text-[11px] font-bold text-[#F4D89A] transition hover:brightness-110"
              >
                Got it ✨
              </button>
            </div>

            <div className="mt-1.5 text-xs leading-relaxed text-[#F5EFE0] sm:text-[13px]">
              <InlineFormatted text={hint.message} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
