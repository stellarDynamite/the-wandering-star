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

export type UnderstandingLevel =
  | 'Demonstrated Understanding'
  | 'Developing'
  | 'Getting Started';

export type RunStatus = 'ACTIVE' | 'ENDED';

export type EngineSource =
  | 'gemini-3.5-flash-lite'
  | 'gemini-2.5-flash-lite'
  | 'gemini-3.8-flash'
  | 'gemini-4-hydrogen'
  | 'deterministic-fallback';

export type TutorActionType = 'SUBMIT' | 'SHOW_SOLUTION' | 'RESET' | 'HINT' | 'hint';

export interface StructuredTutorOutput {
  classification: Classification;
  detected_misconception: string;
  tutor_message: string;
  next_step_recommendation: string;
}

export interface WorkedStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  arrMid: number;
  comparison: string;
  update: string;
}

export interface TurnTraceStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  value: number;
  direction: 'HIGHER' | 'LOWER' | 'AWAKEN';
  nextLow: number;
  nextHigh: number;
  label: string;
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
  understandingLabel: UnderstandingLevel;
  rationale: string;
  nextStepRecommendation: string;
  solutionRevealed: boolean;
  workedSolution: WorkedStep[] | null;
  finalResultText: string;
}

export interface TutorSessionState {
  sessionId: string;
  turnCount: number;
  hintCount: number;
  clarificationUsed: boolean;
  status: RunStatus;
  messages: ChatMessage[];
  summary: RunSummary | null;
  observedGaps: string[];
}

export interface TutorRequest {
  stateToken?: string;
  message?: string;
  action?: TutorActionType;
  low?: number;
  high?: number;
  selectedIndex?: number | null;
}

export interface InitRunResponse {
  session: TutorSessionState;
  stateToken: string;
}

export interface TutorResponse {
  session: TutorSessionState;
  stateToken: string;
  latestTurn: {
    allowedAction: AllowedAction;
    structured: StructuredTutorOutput;
    engine: EngineSource;
  };
}
