import { memo, useMemo, useState } from 'react';
import { MAX_TURNS, TARGET_FREQUENCY } from '../../shared/constants';
import type { AllowedAction, ChatMessage, EngineSource, RunStatus, TurnTraceStep } from '../types';
import { LyraPortrait } from './LyraPortrait';
import { ManualInputDrawer } from './ManualInputDrawer';
import { RpgTooltip } from './RpgTooltip';
import { TutorBrainDrawer } from './TutorBrainDrawer';

export type StarMoveStep = TurnTraceStep;

interface LyraTutorPanelProps {
  readonly messages: readonly ChatMessage[];
  readonly steps: readonly TurnTraceStep[];
  readonly hasFrozenStars: boolean;
  readonly input: string;
  readonly onChangeInput: (val: string) => void;
  readonly onSubmitInput: () => void;
  readonly onSubmitStarPath: () => void;
  readonly onRekindleLast: () => void;
  readonly onRekindleAll: () => void;
  readonly status: RunStatus;
  readonly turnCount: number;
  readonly isLoading: boolean;
  readonly hasSignedToken: boolean;
}

const ACTION_LABELS: Record<AllowedAction, string> = {
  COMPLETE_SUCCESS: 'Verified',
  ASK_CLARIFICATION: 'Clarify',
  GIVE_HINT_1: 'Hint 1',
  GIVE_HINT_2: 'Hint 2',
  REDIRECT_INVALID: 'Redirect',
  REVEAL_SOLUTION_FINAL: 'Solution',
};

const ENGINE_LABELS: Record<EngineSource, { label: string; isFallback: boolean }> = {
  'gemini-3.5-flash-lite': { label: 'Gemini 3.5 Flash Lite', isFallback: false },
  'gemini-2.5-flash-lite': { label: 'Gemini 2.5 Flash Lite', isFallback: false },
  'gemini-3.8-flash': { label: 'Gemini 3.8 Flash', isFallback: false },
  'gemini-4-hydrogen': { label: 'Gemini 4 Hydrogen', isFallback: false },
  'deterministic-fallback': { label: '[Fallback Mode]', isFallback: true },
};

function InlineFormatted({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={idx}
              className="mx-0.5 border border-[#F4D89A]/30 bg-[#090D1F] px-1.5 py-0.5 font-mono text-xs font-bold text-[#F4D89A]"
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
 * Lyra Socratic dialogue panel with aria-live updates, Rekindle controls, and input drawers.
 */
export const LyraTutorPanel = memo(function LyraTutorPanel({
  messages,
  steps,
  hasFrozenStars,
  input,
  onChangeInput,
  onSubmitInput,
  onSubmitStarPath,
  onRekindleLast,
  onRekindleAll,
  status,
  turnCount,
  isLoading,
  hasSignedToken,
}: LyraTutorPanelProps) {
  const [brainOpen, setBrainOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const isRunActive = status === 'ACTIVE' && turnCount < MAX_TURNS;
  const canSubmit = !isLoading && isRunActive;
  const tutorMessages = useMemo(() => messages.filter((m) => m.role === 'tutor'), [messages]);
  const latestTutor = tutorMessages[tutorMessages.length - 1];
  const engineInfo = latestTutor?.engine ? ENGINE_LABELS[latestTutor.engine] : null;
  const actionLabel = isLoading
    ? 'Consulting...'
    : latestTutor?.action
      ? ACTION_LABELS[latestTutor.action]
      : 'Listening';
  const showRekindleChoices = isRunActive && hasFrozenStars && !isLoading;

  return (
    <section
      aria-label="Lyra AI Companion and Submission"
      className="relative z-10 w-full border border-[#F4D89A]/35 bg-[#0D132B]/95 p-3 shadow-[0_8px_28px_rgba(0,0,0,0.5)] sm:p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        <LyraPortrait className="h-16 w-16 shrink-0 sm:h-20 sm:w-20" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-cinzel text-xs font-bold tracking-wider text-[#F4D89A]">
                Lyra • Star Tutor
              </span>
              <span className="border border-[#38BDF8]/40 bg-[#0E243B] px-2 py-0.5 font-mono text-[10px] font-bold text-[#38BDF8]">
                {actionLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setBrainOpen((prev) => !prev)}
                aria-expanded={brainOpen}
                className={`border px-2 py-0.5 text-[10px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D89A] ${
                  brainOpen
                    ? 'border-[#F4D89A] bg-[#2D2412] text-[#F4D89A]'
                    : 'border-[#F4D89A]/35 bg-[#121A3A] text-[#A9A3D8] hover:border-[#F4D89A]'
                }`}
              >
                🧠 Tutor Brain
              </button>

              {engineInfo && (
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold ${
                    engineInfo.isFallback
                      ? 'border border-[#F4D89A]/60 bg-[#321936] text-[#F4D89A]'
                      : 'bg-[#121A3A] text-[#A9A3D8]'
                  }`}
                >
                  {engineInfo.label}
                </span>
              )}

              {messages.length > 2 && (
                <button
                  type="button"
                  onClick={() => setShowHistory((prev) => !prev)}
                  className="border border-[#F4D89A]/30 bg-[#121A3A] px-2 py-0.5 text-[10px] font-bold text-[#A9A3D8] hover:text-[#F5EFE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D89A]"
                >
                  {showHistory ? 'Latest' : `Log (${tutorMessages.length})`}
                </button>
              )}
            </div>
          </div>

          {brainOpen && (
            <TutorBrainDrawer latestTutor={latestTutor} hasSignedToken={hasSignedToken} />
          )}

          <div aria-live="polite" className="mt-2.5 text-sm leading-relaxed text-[#F5EFE0]">
            {isLoading ? (
              <p className="animate-pulse font-cinzel text-xs font-bold tracking-wider text-[#F4D89A]">
                ✦ Lyra is consulting the stars...
              </p>
            ) : showHistory ? (
              <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
                {messages.map((m) => (
                  <div key={m.id} className="border-l-2 border-[#F4D89A]/35 pl-2.5 text-xs">
                    <span className="font-cinzel text-[10px] font-bold text-[#F4D89A]">
                      {m.role === 'learner' ? `You (Turn ${m.turn}): ` : `Lyra (Turn ${m.turn}): `}
                    </span>
                    <InlineFormatted text={m.content} />
                  </div>
                ))}
              </div>
            ) : latestTutor ? (
              <div className="space-y-1.5">
                {latestTutor.content
                  .split('\n')
                  .filter((line) => line.trim() !== '')
                  .map((line, i) => (
                    <p key={i}>
                      <InlineFormatted text={line} />
                    </p>
                  ))}
              </div>
            ) : (
              <p className="text-[#D2D6EE]">
                &ldquo;Trace Binary Search on the 9 burning stars above (click a star, freeze the half that cannot hold{' '}
                <span className="font-mono font-bold text-[#F4D89A]">{TARGET_FREQUENCY}</span>), then transmit your star path to me—or type your explanation directly!&rdquo;
              </p>
            )}
          </div>

          {showRekindleChoices && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {steps.length > 0 && (
                <RpgTooltip text="Thaw frozen stars to fix your last step" position="top" align="left">
                  <button
                    type="button"
                    onClick={onRekindleLast}
                    className="border border-[#F4D89A] bg-[#2D2412] px-3 py-1 text-xs font-bold text-[#F4D89A] shadow-[0_0_12px_rgba(244,216,154,0.25)] transition hover:bg-[#3F3219] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D89A]"
                  >
                    🔥 Rekindle Last Frozen Stars
                  </button>
                </RpgTooltip>
              )}
              <RpgTooltip text="Thaw frozen stars to fix your last step" position="top" align="center">
                <button
                  type="button"
                  onClick={onRekindleAll}
                  className="border border-[#F4D89A]/50 bg-[#1A1A2E] px-3 py-1 text-xs font-bold text-[#F5EFE0] transition hover:border-[#F4D89A] hover:text-[#F4D89A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D89A]"
                >
                  🔥 Rekindle All Stars
                </button>
              </RpgTooltip>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F4D89A]/20 pt-2.5 sm:gap-3 sm:pt-3">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          {steps.length === 0 ? (
            <span className="font-mono text-xs text-[#A9A3D8]">Star Path Log: No steps frozen yet.</span>
          ) : (
            steps.map((s) => (
              <span key={s.iteration} className="border border-[#F4D89A]/30 bg-[#121A3A] px-2 py-0.5 font-mono text-[11px] text-[#F5EFE0]">
                {s.label}
              </span>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canSubmit || steps.length === 0}
            onClick={onSubmitStarPath}
            className="border border-[#F4D89A] bg-gradient-to-r from-[#2D2412] to-[#4A3B1B] px-4 py-1.5 font-cinzel text-xs font-bold text-[#F4D89A] shadow-[0_0_16px_rgba(244,216,154,0.25)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D89A] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isLoading ? '✦ Lyra is consulting the stars...' : '✦ Submit Star Path to Lyra'}
          </button>

          <button
            type="button"
            onClick={() => setManualOpen((prev) => !prev)}
            aria-expanded={manualOpen}
            className="border border-[#38BDF8]/50 bg-[#0E243B] px-3.5 py-1.5 text-xs font-bold text-[#38BDF8] transition hover:bg-[#163657] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            ✍️ Type Answer / Judge Input
          </button>
        </div>
      </div>

      {manualOpen && (
        <ManualInputDrawer
          input={input}
          isRunActive={isRunActive}
          isLoading={isLoading}
          disabled={!canSubmit}
          onChangeInput={onChangeInput}
          onSubmitInput={onSubmitInput}
        />
      )}
    </section>
  );
});
