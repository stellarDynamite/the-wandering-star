import type { InitRunResponse, TurnResponsePayload } from '../types';

export async function fetchInitialRun(): Promise<InitRunResponse> {
  const res = await fetch('/api/tutor');
  if (!res.ok) {
    throw new Error('Failed to initialize signed run state');
  }
  return (await res.json()) as InitRunResponse;
}

export async function submitTurn(params: {
  stateToken: string;
  message: string;
  action?: 'SUBMIT' | 'SHOW_SOLUTION' | 'hint';
}): Promise<TurnResponsePayload> {
  const res = await fetch('/api/tutor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to submit attempt');
  }
  return data as TurnResponsePayload;
}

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
