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
  readonly classification: Classification;
  readonly detected_misconception: string;
  readonly tutor_message: string;
  readonly next_step_recommendation: string;
}

export interface WorkedStep {
  readonly iteration: number;
  readonly low: number;
  readonly high: number;
  readonly mid: number;
  readonly arrMid: number;
  readonly comparison: string;
  readonly update: string;
}

export interface TurnTraceStep {
  readonly iteration: number;
  readonly low: number;
  readonly high: number;
  readonly mid: number;
  readonly value: number;
  readonly direction: 'HIGHER' | 'LOWER' | 'AWAKEN';
  readonly nextLow: number;
  readonly nextHigh: number;
  readonly label: string;
}

export interface ChatMessage {
  readonly id: string;
  readonly role: 'learner' | 'tutor';
  readonly content: string;
  readonly turn: number;
  readonly action?: AllowedAction;
  readonly classification?: Classification;
  readonly detectedMisconception?: string;
  readonly engine?: EngineSource;
  readonly timestamp: string;
}

export interface RunSummary {
  readonly understandingLabel: UnderstandingLevel;
  readonly rationale: string;
  readonly nextStepRecommendation: string;
  readonly solutionRevealed: boolean;
  readonly workedSolution: readonly WorkedStep[] | null;
  readonly finalResultText: string;
}

export interface TutorSessionState {
  readonly sessionId: string;
  readonly turnCount: number;
  readonly hintCount: number;
  readonly clarificationUsed: boolean;
  readonly status: RunStatus;
  readonly messages: readonly ChatMessage[];
  readonly summary: RunSummary | null;
  readonly observedGaps: readonly string[];
}

export interface TutorRequest {
  readonly stateToken?: string;
  readonly message?: string;
  readonly action?: TutorActionType;
  readonly low?: number;
  readonly high?: number;
  readonly selectedIndex?: number | null;
}

export interface InitRunResponse {
  readonly session: TutorSessionState;
  readonly stateToken: string;
}

export interface TutorResponse {
  readonly session: TutorSessionState;
  readonly stateToken: string;
  readonly latestTurn: {
    readonly allowedAction: AllowedAction;
    readonly structured: StructuredTutorOutput;
    readonly engine: EngineSource;
  };
}
