import { useCallback, useState } from 'react';
import { TARGET_INDEX } from '../shared/constants';
import { ConceptGuideModal } from './components/ConceptGuideModal';
import { HintScrollModal } from './components/HintScrollModal';
import { LyraTutorPanel } from './components/LyraTutorPanel';
import { NineStarsConsole } from './components/NineStarsConsole';
import { PixieDustTrail } from './components/PixieDustTrail';
import { RpgStatusHud } from './components/RpgStatusHud';
import { StoryHookScreen } from './components/StoryHookScreen';
import { UnderstandingSummaryCard } from './components/UnderstandingSummaryCard';
import { useObservatorySession } from './hooks/useObservatorySession';
import { playStarSelectPluck } from './utils/soundEngine';

/**
 * Root application shell connecting the Story Hook intro and the 9-Star Observatory Console.
 */
export function App() {
  const [view, setView] = useState<'INTRO' | 'CONSOLE'>('INTRO');
  const [guideOpen, setGuideOpen] = useState(false);
  const [muted, setMuted] = useState(false);

  const obs = useObservatorySession(muted);

  const handleToggleMute = useCallback(() => setMuted((m) => !m), []);
  const handleDimLeft = useCallback(() => obs.applyStarMove('HIGHER'), [obs]);
  const handleDimRight = useCallback(() => obs.applyStarMove('LOWER'), [obs]);
  const handleAwakenTarget = useCallback(() => obs.applyStarMove('AWAKEN'), [obs]);
  const handleSubmitInput = useCallback(() => obs.submitToTutor(obs.input), [obs]);
  const handleSubmitStarPath = useCallback(
    () => obs.submitToTutor(obs.traceExplanation),
    [obs]
  );
  const handleNewRun = useCallback(() => obs.handleNewRun(() => setView('CONSOLE')), [obs]);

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
              session={obs.session}
              isLoading={obs.isLoading}
              muted={muted}
              onToggleMute={handleToggleMute}
              onRequestHint={obs.handleRequestHint}
              onOpenGuide={() => setGuideOpen(true)}
              onShowSolution={obs.handleShowSolution}
              onNewRun={handleNewRun}
            />
            <main className="flex w-full flex-1 flex-col justify-start gap-3">
              {obs.error && (
                <div role="alert" className="border border-[#F472B6] bg-[#321936] px-4 py-2 text-xs font-bold text-[#F9D5E5]">
                  {obs.error}
                </div>
              )}
              <NineStarsConsole
                lowIdx={obs.lowIdx}
                highIdx={obs.highIdx}
                selectedIdx={obs.selectedIdx}
                awakenedIdx={obs.awakenedIdx}
                hintHighlightIdx={obs.hintHighlightIdx}
                rekindledIndices={obs.rekindledIndices}
                lastCalculation={obs.lastCalculation}
                status={obs.session.status}
                onHoverStar={obs.handleHoverStar}
                onSelectStar={obs.handleSelectStar}
                onDimLeft={handleDimLeft}
                onDimRight={handleDimRight}
                onAwakenTarget={handleAwakenTarget}
                onResetStars={obs.resetStarsOnly}
              />
              <LyraTutorPanel
                key={obs.runEpoch}
                messages={obs.session.messages}
                steps={obs.steps}
                hasFrozenStars={obs.hasFrozenStars}
                input={obs.input}
                onChangeInput={obs.setInput}
                onSubmitInput={handleSubmitInput}
                onSubmitStarPath={handleSubmitStarPath}
                onRekindleLast={obs.handleRekindleLast}
                onRekindleAll={obs.handleRekindleAll}
                status={obs.session.status}
                turnCount={obs.session.turnCount}
                isLoading={obs.isLoading}
                hasSignedToken={Boolean(obs.stateToken)}
              />
              {obs.session.summary && (
                <UnderstandingSummaryCard
                  summary={obs.session.summary}
                  starAwakened={obs.awakenedIdx === TARGET_INDEX}
                  onNewRun={handleNewRun}
                />
              )}
            </main>
          </div>
          <ConceptGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
          <HintScrollModal hint={obs.activeHintScroll} onDismiss={obs.dismissHint} />
        </div>
      )}
    </>
  );
}

export default App;
