import { useEffect, useState } from 'react';
import { fetchInitialRun, resetRun, submitTurn } from './api/tutorApi';
import { ConceptGuideModal } from './components/ConceptGuideModal';
import {
  HintScrollModal,
  type ActiveHintScroll,
} from './components/HintScrollModal';
import {
  LyraTutorPanel,
  type StarMoveStep,
} from './components/LyraTutorPanel';
import { NineStarsConsole, STAR_VALUES } from './components/NineStarsConsole';
import { PixieDustTrail } from './components/PixieDustTrail';
import { RpgStatusHud } from './components/RpgStatusHud';
import { StoryHookScreen } from './components/StoryHookScreen';
import { UnderstandingSummaryCard } from './components/UnderstandingSummaryCard';
import type { SessionState } from './types';
import {
  playFreezeFrostChime,
  playRekindleHarpShimmer,
  playStarHoverTick,
  playStarSelectPluck,
  playTutorChime,
  playVictoryArpeggio,
} from './utils/velvetAudio';

const INITIAL_SESSION: SessionState = {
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
 * Converts ONLY the player's actual recorded star-freezing steps into an explanation.
 * Never auto-completes missing steps so Lyra's AI Tutor catches gaps Socratic-style.
 */
function buildExplanationFromSteps(steps: StarMoveStep[]): string {
  if (steps.length === 0) return '';
  const parts: string[] = ['Initialize low = 0, high = 8.'];
  for (const s of steps) {
    if (s.direction === 'AWAKEN') {
      parts.push(
        `Iteration ${s.iteration}: low = ${s.low}, high = ${s.high} -> mid = ${s.mid}, arr[${s.mid}] = ${s.value}. Found at index ${s.mid} after inspecting ${steps.length} middle elements (${steps.map((x) => x.value).join(', ')}).`
      );
    } else if (s.direction === 'HIGHER') {
      parts.push(
        `Iteration ${s.iteration}: low = ${s.low}, high = ${s.high} -> mid = ${s.mid}, arr[${s.mid}] = ${s.value}, 31 > ${s.value} so low = ${s.nextLow}.`
      );
    } else {
      parts.push(
        `Iteration ${s.iteration}: low = ${s.low}, high = ${s.high} -> mid = ${s.mid}, arr[${s.mid}] = ${s.value}, 31 < ${s.value} so high = ${s.nextHigh}.`
      );
    }
  }
  return parts.join(' ');
}

export function App() {
  const [view, setView] = useState<'INTRO' | 'CONSOLE'>('INTRO');
  const [session, setSession] = useState<SessionState>(INITIAL_SESSION);
  const [stateToken, setStateToken] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [activeHintScroll, setActiveHintScroll] =
    useState<ActiveHintScroll | null>(null);
  const [muted, setMuted] = useState(false);

  // 9-Star Burning/Frozen Interactive State (Zero Auto-Solve)
  const [lowIdx, setLowIdx] = useState(0);
  const [highIdx, setHighIdx] = useState(8);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [awakenedIdx, setAwakenedIdx] = useState<number | null>(null);
  const [rekindledIndices, setRekindledIndices] = useState<number[]>([]);
  const [steps, setSteps] = useState<StarMoveStep[]>([]);
  const [lastCalculation, setLastCalculation] = useState<string | null>(null);
  const [hintHighlightIdx, setHintHighlightIdx] = useState<number | null>(null);
  const [runEpoch, setRunEpoch] = useState(0);

  useEffect(() => {
    let active = true;
    fetchInitialRun()
      .then((init) => {
        if (active) {
          setSession(init.session);
          setStateToken(init.stateToken);
        }
      })
      .catch(() => {
        if (active) {
          setError('Unable to reach /api/tutor to initialize signed state.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function triggerRekindleShimmer(indices: number[]) {
    setRekindledIndices(indices);
    window.setTimeout(() => {
      setRekindledIndices([]);
    }, 900);
  }

  function resetStarsOnly() {
    if (input === buildExplanationFromSteps(steps)) {
      setInput('');
    }
    const frozenNow: number[] = [];
    for (let i = 0; i < 9; i++) {
      if (i < lowIdx || i > highIdx) frozenNow.push(i);
    }
    if (frozenNow.length > 0) {
      triggerRekindleShimmer(frozenNow);
    }
    setLowIdx(0);
    setHighIdx(8);
    setSelectedIdx(null);
    setAwakenedIdx(null);
    setSteps([]);
    setLastCalculation(null);
    setHintHighlightIdx(null);
  }

  function handleSelectStar(idx: number) {
    if (idx < lowIdx || idx > highIdx) return;
    playStarSelectPluck(muted, idx);
    setHintHighlightIdx(null);
    setActiveHintScroll(null);
    setSelectedIdx((prev) => (prev === idx ? null : idx));
  }

  function handleDimLeft() {
    if (selectedIdx === null || session.status === 'ENDED') return;
    const val = STAR_VALUES[selectedIdx];
    const nextLow = selectedIdx + 1;
    const iter = steps.length + 1;
    const exactMid = Math.floor((lowIdx + highIdx) / 2);

    const calcText =
      selectedIdx === exactMid
        ? `Midpoint Check: floor((${lowIdx} + ${highIdx}) / 2) = ${selectedIdx} → Star[${selectedIdx}] is ${val}. Since 31 > ${val}, we froze the entire left half (indices ${lowIdx}–${selectedIdx}) in 1 step and updated low = ${nextLow}!`
        : `Checked Star[${selectedIdx}] = ${val} (note: exact midpoint is floor((${lowIdx} + ${highIdx}) / 2) = ${exactMid}). Since 31 > ${val}, we froze indices ${lowIdx}–${selectedIdx} and updated low = ${nextLow}.`;

    const step: StarMoveStep = {
      iteration: iter,
      low: lowIdx,
      high: highIdx,
      mid: selectedIdx,
      value: val,
      direction: 'HIGHER',
      nextLow,
      nextHigh: highIdx,
      label: `Step ${iter}: Checked [${selectedIdx}]=${val} → Higher → Range [${nextLow}..${highIdx}]`,
    };

    const nextSteps = [...steps, step];
    playFreezeFrostChime(muted);
    setSteps(nextSteps);
    setLastCalculation(calcText);
    setInput(buildExplanationFromSteps(nextSteps));
    setLowIdx(nextLow);
    setSelectedIdx(null);
  }

  function handleDimRight() {
    if (selectedIdx === null || session.status === 'ENDED') return;
    const val = STAR_VALUES[selectedIdx];
    const nextHigh = selectedIdx - 1;
    const iter = steps.length + 1;
    const exactMid = Math.floor((lowIdx + highIdx) / 2);

    const calcText =
      selectedIdx === exactMid
        ? `Midpoint Check: floor((${lowIdx} + ${highIdx}) / 2) = ${selectedIdx} → Star[${selectedIdx}] is ${val}. Since 31 < ${val}, we froze the entire right half (indices ${selectedIdx}–${highIdx}) in 1 step and updated high = ${nextHigh}!`
        : `Checked Star[${selectedIdx}] = ${val} (note: exact midpoint is floor((${lowIdx} + ${highIdx}) / 2) = ${exactMid}). Since 31 < ${val}, we froze indices ${selectedIdx}–${highIdx} and updated high = ${nextHigh}.`;

    const step: StarMoveStep = {
      iteration: iter,
      low: lowIdx,
      high: highIdx,
      mid: selectedIdx,
      value: val,
      direction: 'LOWER',
      nextLow: lowIdx,
      nextHigh,
      label: `Step ${iter}: Checked [${selectedIdx}]=${val} → Lower → Range [${lowIdx}..${nextHigh}]`,
    };

    const nextSteps = [...steps, step];
    playFreezeFrostChime(muted);
    setSteps(nextSteps);
    setLastCalculation(calcText);
    setInput(buildExplanationFromSteps(nextSteps));
    setHighIdx(nextHigh);
    setSelectedIdx(null);
  }

  function handleAwakenTarget() {
    if (selectedIdx === null || session.status === 'ENDED') return;
    const val = STAR_VALUES[selectedIdx];
    const iter = steps.length + 1;
    const exactMid = Math.floor((lowIdx + highIdx) / 2);

    const calcText = `Midpoint Check: floor((${lowIdx} + ${highIdx}) / 2) = ${exactMid} → Star[${selectedIdx}] is 31! Target matched at index ${selectedIdx} after ${iter} ${iter === 1 ? 'check' : 'checks'}.`;

    const step: StarMoveStep = {
      iteration: iter,
      low: lowIdx,
      high: highIdx,
      mid: selectedIdx,
      value: val,
      direction: 'AWAKEN',
      nextLow: lowIdx,
      nextHigh: highIdx,
      label: `Step ${iter}: Awakened [${selectedIdx}]=${val} → Star 31 Found!`,
    };

    const nextSteps = [...steps, step];
    playVictoryArpeggio(muted);
    setSteps(nextSteps);
    setLastCalculation(calcText);
    setInput(buildExplanationFromSteps(nextSteps));
    setAwakenedIdx(selectedIdx);
    setSelectedIdx(null);
  }

  function handleRekindleLast() {
    if (steps.length === 0 || session.status === 'ENDED') return;
    const popped = steps[steps.length - 1];
    const remaining = steps.slice(0, -1);

    const thawed: number[] = [];
    for (let i = popped.low; i <= popped.high; i++) {
      if (i < lowIdx || i > highIdx) thawed.push(i);
    }

    playRekindleHarpShimmer(muted);
    triggerRekindleShimmer(thawed);
    setLowIdx(popped.low);
    setHighIdx(popped.high);
    setSelectedIdx(null);
    setAwakenedIdx(null);
    setSteps(remaining);
    setInput(buildExplanationFromSteps(remaining));
    setLastCalculation(
      `Rekindled the most recently frozen stars back to Range [${popped.low}..${popped.high}]. Select your next midpoint star and try again!`
    );
  }

  function handleRekindleAll() {
    if (session.status === 'ENDED') return;
    playRekindleHarpShimmer(muted);
    resetStarsOnly();
    setLastCalculation(
      'All 9 stars have been rekindled into warm burning starlight (Range [0..8]).'
    );
  }

  async function ensureToken(): Promise<string> {
    if (stateToken) return stateToken;
    const init = await fetchInitialRun();
    setSession(init.session);
    setStateToken(init.stateToken);
    return init.stateToken;
  }

  async function submitToTutor(messageText: string) {
    if (isLoading || session.status === 'ENDED') return;
    setError(null);
    setIsLoading(true);
    try {
      const token = await ensureToken();
      const payload = await submitTurn({
        stateToken: token,
        message: messageText,
        action: 'SUBMIT',
      });
      setSession(payload.session);
      setStateToken(payload.stateToken);

      // Keep Burning/Frozen sky state and editable trace intact while run is ACTIVE!
      if (payload.session.status === 'ENDED') {
        setInput('');
      }

      if (payload.latestTurn.allowedAction === 'COMPLETE_SUCCESS') {
        playVictoryArpeggio(muted);
      } else {
        playTutorChime(muted);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach /api/tutor.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRequestHint() {
    const maxHints = session.clarificationUsed ? 1 : 2;
    if (isLoading || session.status !== 'ACTIVE' || session.hintCount >= maxHints) {
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      const token = await ensureToken();
      const payload = await submitTurn({
        stateToken: token,
        message: 'I need a hint',
        action: 'hint',
      });
      setSession(payload.session);
      setStateToken(payload.stateToken);
      const midpointIdx =
        lowIdx <= highIdx ? Math.floor((lowIdx + highIdx) / 2) : null;
      setHintHighlightIdx(midpointIdx);
      setActiveHintScroll({
        hintNumber: payload.session.hintCount,
        maxHints: payload.session.clarificationUsed ? 1 : 2,
        message: payload.latestTurn.structured.tutor_message,
      });
      playTutorChime(muted);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to request hint.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleShowSolution() {
    if (isLoading || session.status === 'ENDED') return;
    setError(null);
    setIsLoading(true);
    try {
      const token = await ensureToken();
      const payload = await submitTurn({
        stateToken: token,
        message: '',
        action: 'SHOW_SOLUTION',
      });
      setSession(payload.session);
      setStateToken(payload.stateToken);
      setInput('');
      playTutorChime(muted);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reveal solution.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleNewRun() {
    if (isLoading) return;
    setError(null);
    setIsLoading(true);
    setStateToken(null);
    setSession(INITIAL_SESSION);
    setActiveHintScroll(null);
    setInput('');
    setLowIdx(0);
    setHighIdx(8);
    setSelectedIdx(null);
    setAwakenedIdx(null);
    setRekindledIndices([]);
    setSteps([]);
    setLastCalculation(null);
    setHintHighlightIdx(null);
    setRunEpoch((e) => e + 1);
    setView('CONSOLE');
    try {
      const fresh = await resetRun();
      setSession(fresh.session);
      setStateToken(fresh.stateToken);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to start a new run.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  const hasFrozenStars = lowIdx > 0 || highIdx < 8 || steps.length > 0;

  return (
    <>
      <PixieDustTrail />

      {view === 'INTRO' ? (
        <StoryHookScreen
          onEnterConsole={() => {
            playStarSelectPluck(muted, 1);
            setView('CONSOLE');
          }}
        />
      ) : (
        <div className="relative min-h-dvh w-full overflow-x-hidden overflow-y-auto bg-[#090D1F] text-[#F5EFE0]">
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0"
            style={{
              background:
                'radial-gradient(circle at 20% 15%, rgba(56,189,248,0.12), transparent 45%), radial-gradient(circle at 80% 25%, rgba(244,114,182,0.1), transparent 45%)',
            }}
          />

          <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-6xl flex-col justify-between gap-2.5 px-4 py-3 sm:gap-3 sm:px-6 sm:py-4">
            <RpgStatusHud
              session={session}
              isLoading={isLoading}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
              onRequestHint={handleRequestHint}
              onOpenGuide={() => setGuideOpen(true)}
              onShowSolution={handleShowSolution}
              onNewRun={handleNewRun}
            />

            <main className="flex w-full flex-1 flex-col justify-start gap-3">
              {error && (
                <div
                  role="alert"
                  className="border border-[#F472B6] bg-[#321936] px-4 py-2 text-xs font-bold text-[#F9D5E5]"
                >
                  {error}
                </div>
              )}

              <NineStarsConsole
                lowIdx={lowIdx}
                highIdx={highIdx}
                selectedIdx={selectedIdx}
                awakenedIdx={awakenedIdx}
                hintHighlightIdx={hintHighlightIdx}
                rekindledIndices={rekindledIndices}
                lastCalculation={lastCalculation}
                status={session.status}
                onHoverStar={() => playStarHoverTick(muted)}
                onSelectStar={handleSelectStar}
                onDimLeft={handleDimLeft}
                onDimRight={handleDimRight}
                onAwakenTarget={handleAwakenTarget}
                onResetStars={resetStarsOnly}
              />

              <LyraTutorPanel
                key={runEpoch}
                messages={session.messages}
                steps={steps}
                hasFrozenStars={hasFrozenStars}
                input={input}
                onChangeInput={setInput}
                onSubmitInput={() => submitToTutor(input)}
                onSubmitStarPath={() =>
                  submitToTutor(buildExplanationFromSteps(steps))
                }
                onRekindleLast={handleRekindleLast}
                onRekindleAll={handleRekindleAll}
                status={session.status}
                turnCount={session.turnCount}
                isLoading={isLoading}
                hasSignedToken={Boolean(stateToken)}
              />

              {session.summary && (
                <UnderstandingSummaryCard
                  summary={session.summary}
                  starAwakened={awakenedIdx === 5}
                  onNewRun={handleNewRun}
                />
              )}
            </main>
          </div>

          <ConceptGuideModal
            open={guideOpen}
            onClose={() => setGuideOpen(false)}
          />

          <HintScrollModal
            hint={activeHintScroll}
            onDismiss={() => {
              setActiveHintScroll(null);
              setHintHighlightIdx(null);
            }}
          />
        </div>
      )}
    </>
  );
}

export default App;
