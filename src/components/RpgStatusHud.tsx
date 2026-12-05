import { memo } from 'react';
import { MAX_HINTS, MAX_HINTS_AFTER_CLARIFICATION, MAX_TURNS, TARGET_FREQUENCY } from '../../shared/constants';
import type { SessionState } from '../types';
import { RpgTooltip } from './RpgTooltip';

interface RpgStatusHudProps {
  session: SessionState;
  isLoading: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onRequestHint: () => void;
  onOpenGuide: () => void;
  onShowSolution: () => void;
  onNewRun: () => void;
}

/**
 * Top telemetry HUD bar displaying turns, interactive hint button, clarification status, and controls.
 */
export const RpgStatusHud = memo(function RpgStatusHud({
  session,
  isLoading,
  muted,
  onToggleMute,
  onRequestHint,
  onOpenGuide,
  onShowSolution,
  onNewRun,
}: RpgStatusHudProps) {
  const isEnded = session.status === 'ENDED';
  const maxHints = session.clarificationUsed ? MAX_HINTS_AFTER_CLARIFICATION : MAX_HINTS;
  const maxHintsLabel = session.clarificationUsed
    ? `${MAX_HINTS} (${MAX_HINTS_AFTER_CLARIFICATION} cap)`
    : String(MAX_HINTS);
  const hintsDisabled = isLoading || session.hintCount >= maxHints || isEnded;

  return (
    <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 border border-[#F4D89A]/25 bg-[#0D132B]/90 px-3 py-2.5 backdrop-blur-md sm:gap-3 sm:px-4 sm:py-3">
      <div className="flex items-center gap-3">
        <span className="flex h-8 w-8 items-center justify-center border border-[#F4D89A] bg-[#1D2850] font-pixel text-xs font-bold text-[#F4D89A]">
          {TARGET_FREQUENCY}
        </span>
        <div>
          <h1 className="font-cinzel text-xs font-extrabold tracking-widest text-[#F4D89A] sm:text-sm">
            SIGNAL {TARGET_FREQUENCY}: THE WANDERING STAR
          </h1>
          <p className="text-[11px] text-[#A9A3D8]">9-Star Observatory Console</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold">
        <span
          data-testid="telemetry-turn"
          className="border border-[#F4D89A]/35 bg-[#121A3A] px-2.5 py-1 text-[#F5EFE0]"
        >
          <span className="text-[#F472B6]">♥</span> Turns:{' '}
          <span className="text-[#F4D89A]">
            {session.turnCount} / {MAX_TURNS}
          </span>
        </span>

        <RpgTooltip text="Click for a visual sky clue — 2 max" position="bottom" align="center">
          <button
            type="button"
            data-testid="telemetry-hints"
            onClick={onRequestHint}
            disabled={hintsDisabled}
            className={`cursor-pointer rounded-full border px-3 py-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D89A] ${
              hintsDisabled
                ? 'cursor-not-allowed border-[#F4D89A]/25 bg-[#121A3A] text-[#A9A3D8] opacity-50'
                : 'border-[#38BDF8]/80 bg-gradient-to-r from-[#112545] via-[#1B2B52] to-[#2E2513] text-[#F5EFE0] shadow-[0_0_14px_rgba(56,189,248,0.35),0_0_8px_rgba(244,216,154,0.25)] hover:border-[#F4D89A] hover:shadow-[0_0_20px_rgba(244,216,154,0.55)]'
            }`}
          >
            <span className="text-[#F4D89A]">✦</span> Hints (
            <span className="text-[#F4D89A]">
              {session.hintCount}/{maxHintsLabel}
            </span>
            )
          </button>
        </RpgTooltip>

        <span
          data-testid="telemetry-clarification"
          className={`border px-2.5 py-1 ${
            session.clarificationUsed
              ? 'border-[#A9A3D8]/35 bg-[#121A3A] text-[#A9A3D8]'
              : 'border-[#38BDF8]/45 bg-[#0E243B] text-[#38BDF8]'
          }`}
        >
          ◈ Clarify: {session.clarificationUsed ? 'Used' : 'Ready'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute RPG sound effects' : 'Mute RPG sound effects'}
          title={muted ? 'Sound muted' : 'Velvet low-pass audio active'}
          className="border border-[#F4D89A]/45 bg-[#141E42] px-2.5 py-1.5 text-xs font-bold text-[#F4D89A] transition hover:border-[#F4D89A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D89A]"
        >
          {muted ? '🔇' : '🔊'}
        </button>

        <RpgTooltip text="View Binary Search formulas & rules" position="bottom" align="center">
          <button
            type="button"
            onClick={onOpenGuide}
            className="border border-[#F4D89A]/45 bg-[#141E42] px-3 py-1.5 text-xs font-bold text-[#F5EFE0] transition hover:border-[#F4D89A] hover:text-[#F4D89A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D89A]"
          >
            📖 Concept Guide
          </button>
        </RpgTooltip>

        <button
          type="button"
          onClick={onShowSolution}
          disabled={isEnded || isLoading}
          className="border border-[#F472B6]/50 bg-[#321936] px-3 py-1.5 text-xs font-bold text-[#F9D5E5] transition hover:bg-[#432148] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:opacity-40"
        >
          ⚑ Show Solution
        </button>

        <button
          type="button"
          onClick={onNewRun}
          disabled={isLoading}
          className="border border-[#38BDF8]/55 bg-[#0E243B] px-3 py-1.5 text-xs font-bold text-[#38BDF8] transition hover:bg-[#143454] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] disabled:cursor-not-allowed disabled:opacity-40"
        >
          ↻ Start New Run
        </button>
      </div>
    </header>
  );
});
