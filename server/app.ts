import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express, type Request, type Response } from 'express';
import { CONCEPT_CARD } from './conceptCard.js';
import {
  GeminiTutorAdapter,
  MODEL_CASCADE,
  processTutorTurn,
  type LlmAdapter,
} from './geminiService.js';
import {
  createSignedInitialSession,
  signStateToken,
  verifyStateToken,
} from './stateToken.js';
import type { TurnRequestBody, TurnResponsePayload } from './types.js';

export interface CreateAppOptions {
  adapter?: LlmAdapter;
  serveStatic?: boolean;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  const adapter = options.adapter ?? new GeminiTutorAdapter();

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() !== '' &&
        process.env.GEMINI_API_KEY.trim() !== 'your_gemini_api_key_here'
    );
    res.json({
      status: 'ok',
      geminiConfigured: hasKey,
      modelCascade: MODEL_CASCADE,
      statelessHmac: true,
    });
  });

  app.get('/api/concept-card', (_req: Request, res: Response) => {
    res.json({
      title: CONCEPT_CARD.title,
      array: CONCEPT_CARD.array,
      target: CONCEPT_CARD.target,
      algorithmSteps: CONCEPT_CARD.algorithmSteps,
      requiredExplanationPoints: CONCEPT_CARD.requiredExplanationPoints,
    });
  });

  const handleInitOrReset = (_req: Request, res: Response) => {
    const { session, stateToken } = createSignedInitialSession();
    res.json({ session, stateToken });
  };

  app.get('/api/tutor', handleInitOrReset);
  app.get('/api/session', handleInitOrReset);
  app.post('/api/reset', handleInitOrReset);

  const handleTutorTurn = async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as TurnRequestBody;

      if (body.action === 'RESET') {
        handleInitOrReset(req, res);
        return;
      }

      // Strictly verify cryptographic HMAC-SHA256 stateToken; never trust raw client counters
      const verifiedSession = verifyStateToken(body.stateToken);
      if (!verifiedSession) {
        res.status(400).json({
          error: 'Invalid State Token',
        });
        return;
      }

      if (verifiedSession.status === 'ENDED' || verifiedSession.turnCount >= 3) {
        res.status(409).json({
          error: 'This run has already ended. Please start a new run.',
          session: verifiedSession,
          stateToken: body.stateToken,
        });
        return;
      }

      const normalizedAction =
        typeof body.action === 'string' ? body.action.toUpperCase() : 'SUBMIT';

      if (normalizedAction === 'HINT') {
        const { getMaxHintsAllowed } = await import('./stateMachine.js');
        if (verifiedSession.hintCount >= getMaxHintsAllowed(verifiedSession.clarificationUsed)) {
          res.status(409).json({
            error: 'Hint limit reached for this run.',
            session: verifiedSession,
            stateToken: body.stateToken,
          });
          return;
        }
      }

      const action =
        normalizedAction === 'SHOW_SOLUTION'
          ? 'SHOW_SOLUTION'
          : normalizedAction === 'HINT'
            ? 'HINT'
            : 'SUBMIT';
      const rawInput = typeof body.message === 'string' ? body.message : '';

      const result = await processTutorTurn({
        session: verifiedSession,
        rawInput,
        action,
        adapter,
      });

      const nextStateToken = signStateToken(result.updatedSession);

      const payload: TurnResponsePayload = {
        session: result.updatedSession,
        stateToken: nextStateToken,
        latestTurn: {
          allowedAction: result.plan.allowedAction,
          structured: result.structured,
          engine: result.engine,
        },
      };

      res.json(payload);
    } catch (err) {
      console.error(
        '[API /api/tutor] Unexpected error:',
        err instanceof Error ? err.message : 'Unknown error'
      );
      res.status(500).json({
        error: 'Unable to process turn right now. Please try again.',
      });
    }
  };

  app.post('/api/tutor', handleTutorTurn);
  app.post('/api/chat', handleTutorTurn);

  if (options.serveStatic !== false && process.env.NODE_ENV === 'production') {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const clientDistDir = path.resolve(__dirname, '..', 'dist');
    app.use(express.static(clientDistDir));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  return app;
}
