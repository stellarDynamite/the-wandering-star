import type { InitRunResponse, TutorActionType, TutorRequest, TutorResponse } from '../../shared/types';

/** Fetch a fresh signed run token and initial tutor session from the backend. */
export async function fetchInitialRun(): Promise<InitRunResponse> {
  const res = await fetch('/api/tutor');
  if (!res.ok) {
    throw new Error('Failed to initialize signed run state');
  }
  return (await res.json()) as InitRunResponse;
}

/** Submit a learner attempt, hint request, or solution reveal along with optional search bounds. */
export async function submitTurn(params: {
  stateToken: string;
  message: string;
  action?: TutorActionType;
  low?: number;
  high?: number;
  selectedIndex?: number | null;
}): Promise<TutorResponse> {
  const payload: TutorRequest = {
    stateToken: params.stateToken,
    message: params.message,
    action: params.action,
    low: params.low,
    high: params.high,
    selectedIndex: params.selectedIndex,
  };

  const res = await fetch('/api/tutor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await res.json()) as Partial<TutorResponse> & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Failed to submit attempt');
  }
  return data as TutorResponse;
}

/** Request a stateless reset returning a brand-new signed session token. */
export async function resetRun(): Promise<InitRunResponse> {
  const res = await fetch('/api/tutor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'RESET' }),
  });
  if (!res.ok) {
    throw new Error('Failed to reset run');
  }
  return (await res.json()) as InitRunResponse;
}
