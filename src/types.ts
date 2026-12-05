export type Classification =
  | 'CORRECT'
  | 'PARTIAL'
  | 'INCORRECT'
  | 'CLARIFICATION_NEEDED'
  | 'AMBIGUOUS_FRAGMENT'
  | 'OFF_TOPIC'
  | 'PROMPT_INJECTION'
  | 'SHOW_SOLUTION';

export type AllowedAction =
  | 'COMPLETE_SUCCESS'
  | 'ASK_CLARIFICATION'
  | 'GIVE_HINT_1'
  | 'GIVE_HINT_2'
  | 'REVEAL_SOLUTION_FINAL'
  | 'REDIRECT_INVALID';

export type UnderstandingLabel =
  | 'Demonstrated Understanding'
  | 'Developing'
  | 'Getting Started';

export type RunStatus = 'ACTIVE' | 'ENDED';

export type EngineSource =
  | 'gemini-4-hydrogen'
  | 'gemini-3.8-flash'
  | 'gemini-3.5-flash-lite'
  | 'deterministic-fallback';

export interface WorkedStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  arrMid: number;
  comparison: string;
  update: string;
}

export interface ChatMessage {
  id: string;
  role: 'learner' | 'tutor';
  content: string;
  turn: number;
  action?: AllowedAction;
  classification?: Classification;
  detectedMisconception?: string;
  engine?: EngineSource;
  timestamp: string;
}

export interface RunSummary {
  understandingLabel: UnderstandingLabel;
  rationale: string;
  nextStepRecommendation: string;
  solutionRevealed: boolean;
  workedSolution: WorkedStep[] | null;
  finalResultText: string;
}

export interface SessionState {
  sessionId: string;
  turnCount: number;
  hintCount: number;
  clarificationUsed: boolean;
  status: RunStatus;
  messages: ChatMessage[];
  summary: RunSummary | null;
  observedGaps: string[];
}

export interface InitRunResponse {
  session: SessionState;
  stateToken: string;
}

export interface TurnResponsePayload {
  session: SessionState;
  stateToken: string;
  latestTurn: {
    allowedAction: AllowedAction;
    structured: {
      classification: Classification;
      detected_misconception: string;
      tutor_message: string;
      next_step_recommendation: string;
    };
    engine: EngineSource;
  };
}
