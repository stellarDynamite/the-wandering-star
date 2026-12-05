import { useCallback, useEffect, useMemo, useState } from 'react';
import { MAX_HINTS, MAX_HINTS_AFTER_CLARIFICATION, STAR_FREQUENCIES } from '../../shared/constants';
import { fetchInitialRun, resetRun, submitTurn } from '../api/tutorApi';
import type { ActiveHintScroll } from '../components/HintScrollModal';
import type { StarMoveStep } from '../components/LyraTutorPanel';
import type { SessionState } from '../types';
import {
  playFreezeFrostChime,
  playRekindleHarpShimmer,
  playStarHoverTick,
  playStarSelectPluck,
  playTutorChime,
  playVictoryArpeggio,
} from '../utils/soundEngine';
import { buildExplanationFromSteps, createStarMoveStep, INITIAL_SESSION } from '../utils/traceHelpers';

const INITIAL_HIGH_IDX = STAR_FREQUENCIES.length - 1;

/**
 * Custom React hook encapsulating observatory star boundaries, signed tutor requests,
 * sound cues, hint modal state, and complete run resets.
 */
export function useObservatorySession(muted: boolean) {
  const [session, setSession] = useState<SessionState>(INITIAL_SESSION);
  const [stateToken, setStateToken] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeHintScroll, setActiveHintScroll] = useState<ActiveHintScroll | null>(null);

  const [lowIdx, setLowIdx] = useState(0);
  const [highIdx, setHighIdx] = useState(INITIAL_HIGH_IDX);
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
        if (!active) return;
        setSession(init.session);
        setStateToken(init.stateToken);
      })
      .catch(() => {
        if (active) setError('Unable to reach /api/tutor to initialize signed state.');
      });
    return () => {
      active = false;
    };
  }, []);

  const triggerRekindleShimmer = useCallback((indices: number[]) => {
    setRekindledIndices(indices);
    window.setTimeout(() => setRekindledIndices([]), 900);
  }, []);

  const resetStarsOnly = useCallback(() => {
    if (input === buildExplanationFromSteps(steps)) setInput('');
    const frozenNow: number[] = [];
    for (let i = 0; i <= INITIAL_HIGH_IDX; i++) {
      if (i < lowIdx || i > highIdx) frozenNow.push(i);
    }
    if (frozenNow.length > 0) triggerRekindleShimmer(frozenNow);
    setLowIdx(0);
    setHighIdx(INITIAL_HIGH_IDX);
    setSelectedIdx(null);
    setAwakenedIdx(null);
    setSteps([]);
    setLastCalculation(null);
    setHintHighlightIdx(null);
  }, [highIdx, input, lowIdx, steps, triggerRekindleShimmer]);

  const handleSelectStar = useCallback((idx: number) => {
    if (idx < lowIdx || idx > highIdx) return;
    playStarSelectPluck(muted, idx);
    setHintHighlightIdx(null);
    setActiveHintScroll(null);
    setSelectedIdx((prev) => (prev === idx ? null : idx));
  }, [highIdx, lowIdx, muted]);

  const applyStarMove = useCallback((direction: 'HIGHER' | 'LOWER' | 'AWAKEN') => {
    if (selectedIdx === null || session.status === 'ENDED') return;
    const { step, calcText, nextLow, nextHigh } = createStarMoveStep({
      iteration: steps.length + 1,
      lowIdx,
      highIdx,
      selectedIdx,
      direction,
    });
    const nextSteps = [...steps, step];
    if (direction === 'AWAKEN') {
      playVictoryArpeggio(muted);
      setAwakenedIdx(selectedIdx);
    } else {
      playFreezeFrostChime(muted);
      setLowIdx(nextLow);
      setHighIdx(nextHigh);
    }
    setSteps(nextSteps);
    setLastCalculation(calcText);
    setInput(buildExplanationFromSteps(nextSteps));
    setSelectedIdx(null);
  }, [highIdx, lowIdx, muted, selectedIdx, session.status, steps]);

  const handleRekindleLast = useCallback(() => {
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
  }, [highIdx, lowIdx, muted, session.status, steps, triggerRekindleShimmer]);

  const handleRekindleAll = useCallback(() => {
    if (session.status === 'ENDED') return;
    playRekindleHarpShimmer(muted);
    resetStarsOnly();
    setLastCalculation('All 9 stars have been rekindled into warm burning starlight (Range [0..8]).');
  }, [muted, resetStarsOnly, session.status]);

  const ensureToken = useCallback(async (): Promise<string> => {
    if (stateToken) return stateToken;
    const init = await fetchInitialRun();
    setSession(init.session);
    setStateToken(init.stateToken);
    return init.stateToken;
  }, [stateToken]);

  const submitToTutor = useCallback(async (messageText: string) => {
    if (isLoading || session.status === 'ENDED') return;
    setError(null);
    setIsLoading(true);
    try {
      const token = await ensureToken();
      const payload = await submitTurn({
        stateToken: token,
        message: messageText,
        action: 'SUBMIT',
        low: lowIdx,
        high: highIdx,
        selectedIndex: selectedIdx,
      });
      setSession(payload.session);
      setStateToken(payload.stateToken);
      if (payload.session.status === 'ENDED') setInput('');
      if (payload.latestTurn.allowedAction === 'COMPLETE_SUCCESS') playVictoryArpeggio(muted);
      else playTutorChime(muted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach /api/tutor.');
    } finally {
      setIsLoading(false);
    }
  }, [ensureToken, highIdx, isLoading, lowIdx, muted, session.status]);

  const handleRequestHint = useCallback(async () => {
    const maxHints = session.clarificationUsed ? MAX_HINTS_AFTER_CLARIFICATION : MAX_HINTS;
    if (isLoading || session.status !== 'ACTIVE' || session.hintCount >= maxHints) return;
    setError(null);
    setIsLoading(true);
    try {
      const token = await ensureToken();
      const payload = await submitTurn({
        stateToken: token,
        message: 'I need a hint',
        action: 'hint',
        low: lowIdx,
        high: highIdx,
      });
      setSession(payload.session);
      setStateToken(payload.stateToken);
      setHintHighlightIdx(lowIdx <= highIdx ? Math.floor((lowIdx + highIdx) / 2) : null);
      setActiveHintScroll({
        hintNumber: payload.session.hintCount,
        maxHints: payload.session.clarificationUsed ? MAX_HINTS_AFTER_CLARIFICATION : MAX_HINTS,
        message: payload.latestTurn.structured.tutor_message,
      });
      playTutorChime(muted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request hint.');
    } finally {
      setIsLoading(false);
    }
  }, [ensureToken, highIdx, isLoading, lowIdx, muted, session.clarificationUsed, session.hintCount, session.status]);

  const handleShowSolution = useCallback(async () => {
    if (isLoading || session.status === 'ENDED') return;
    setError(null);
    setIsLoading(true);
    try {
      const token = await ensureToken();
      const payload = await submitTurn({ stateToken: token, message: '', action: 'SHOW_SOLUTION', low: lowIdx, high: highIdx });
      setSession(payload.session);
      setStateToken(payload.stateToken);
      setInput('');
      playTutorChime(muted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reveal solution.');
    } finally {
      setIsLoading(false);
    }
  }, [ensureToken, highIdx, isLoading, lowIdx, muted, session.status]);

  const handleNewRun = useCallback(async (onAfterReset?: () => void) => {
    if (isLoading) return;
    setError(null);
    setIsLoading(true);
    setStateToken(null);
    setSession(INITIAL_SESSION);
    setActiveHintScroll(null);
    setInput('');
    setLowIdx(0);
    setHighIdx(INITIAL_HIGH_IDX);
    setSelectedIdx(null);
    setAwakenedIdx(null);
    setRekindledIndices([]);
    setSteps([]);
    setLastCalculation(null);
    setHintHighlightIdx(null);
    setRunEpoch((e) => e + 1);
    onAfterReset?.();
    try {
      const fresh = await resetRun();
      setSession(fresh.session);
      setStateToken(fresh.stateToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start a new run.');
    } finally {
      setIsLoading(false);
    }
  }, [isLoading]);

  const dismissHint = useCallback(() => {
    setActiveHintScroll(null);
    setHintHighlightIdx(null);
  }, []);

  const handleHoverStar = useCallback(() => playStarHoverTick(muted), [muted]);
  const traceExplanation = useMemo(() => buildExplanationFromSteps(steps), [steps]);
  const hasFrozenStars = lowIdx > 0 || highIdx < INITIAL_HIGH_IDX || steps.length > 0;

  return {
    session, stateToken, input, setInput, isLoading, error, activeHintScroll, dismissHint,
    lowIdx, highIdx, selectedIdx, awakenedIdx, rekindledIndices, steps, lastCalculation,
    hintHighlightIdx, runEpoch, hasFrozenStars, traceExplanation, resetStarsOnly,
    handleSelectStar, applyStarMove, handleRekindleLast, handleRekindleAll, submitToTutor,
    handleRequestHint, handleShowSolution, handleNewRun, handleHoverStar,
  };
}
