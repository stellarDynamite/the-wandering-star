import path from 'node:path';
import express, { type Express, type Request, type Response } from 'express';
import { MAX_TURNS } from '../shared/constants.js';
import type { TutorRequest, TutorResponse } from '../shared/types.js';
import { CONCEPT_CARD } from './conceptCard.js';
import {
  createRateLimiter,
  createSignedInitialSession,
  isValidMonotonicStep,
  normalizeSearchBounds,
  normalizeSelectedIndex,
  securityHeadersMiddleware,
  signStateToken,
  verifyStateToken,
} from './security.js';
import { getMaxHintsAllowed } from './stateMachine.js';
import {
  BoundedTtlCache,
  type CachedTurnPayload,
  createPreseededTutorCache,
  GeminiTutorAdapter,
  type LlmAdapter,
  MODEL_CASCADE,
  processTutorTurn,
} from './tutorEngine.js';

export interface CreateAppOptions {
  adapter?: LlmAdapter;
  serveStatic?: boolean;
  rateLimitMax?: number;
  cache?: BoundedTtlCache<CachedTurnPayload>;
}

function getCommitSha(): string {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA?.trim();
  return sha && sha.length > 0 ? sha : 'local';
}

/** Creates the hardened Express API application. */
export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  const adapter = options.adapter ?? new GeminiTutorAdapter();
  const cache = options.cache ?? createPreseededTutorCache();
  const limiter = createRateLimiter(options.rateLimitMax);

  app.use(securityHeadersMiddleware);
  app.use('/api', (_req, res, next) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Commit-Sha', getCommitSha());
    next();
  });
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() !== '' &&
        process.env.GEMINI_API_KEY.trim() !== 'your_gemini_api_key_here'
    );
    res.json({
      ok: true,
      commit: getCommitSha(),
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
    });
  });

  const handleInitOrReset = (_req: Request, res: Response) => {
    res.json(createSignedInitialSession());
  };

  app.get('/api/tutor', handleInitOrReset);
  app.get('/api/session', handleInitOrReset);
  app.post('/api/reset', handleInitOrReset);

  const handleTutorTurn = async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as TutorRequest;
      const normalized =
        typeof body.action === 'string' ? body.action.toUpperCase() : 'SUBMIT';

      if (normalized === 'RESET') {
        handleInitOrReset(req, res);
        return;
      }

      const verifiedSession = verifyStateToken(body.stateToken);
      if (!verifiedSession) {
        res.status(400).json({ error: 'Invalid State Token' });
        return;
      }

      if (
        verifiedSession.status === 'ENDED' ||
        verifiedSession.turnCount >= MAX_TURNS
      ) {
        res.status(409).json({
          error: 'This run has already ended. Please start a new run.',
          session: verifiedSession,
          stateToken: body.stateToken,
        });
        return;
      }

      if (
        normalized === 'HINT' &&
        verifiedSession.hintCount >=
          getMaxHintsAllowed(verifiedSession.clarificationUsed)
      ) {
        res.status(409).json({
          error: 'Hint limit reached for this run.',
          session: verifiedSession,
          stateToken: body.stateToken,
        });
        return;
      }

      const action =
        normalized === 'SHOW_SOLUTION'
          ? 'SHOW_SOLUTION'
          : normalized === 'HINT'
            ? 'HINT'
            : 'SUBMIT';
      const rawInput = typeof body.message === 'string' ? body.message : '';
      const bounds = normalizeSearchBounds(body.low, body.high);
      const selectedIndex = normalizeSelectedIndex(body.selectedIndex);

      const result = await processTutorTurn({
        session: verifiedSession,
        rawInput,
        action,
        bounds,
        selectedIndex,
        adapter,
        cache,
      });

      if (!isValidMonotonicStep(verifiedSession, result.updatedSession)) {
        res.status(400).json({ error: 'Invalid state transition' });
        return;
      }

      const payload: TutorResponse = {
        session: result.updatedSession,
        stateToken: signStateToken(result.updatedSession),
        latestTurn: {
          allowedAction: result.plan.allowedAction,
          structured: result.structured,
          engine: result.engine,
        },
      };
      res.json(payload);
    } catch {
      res.status(500).json({
        error: 'Unable to process tutor request',
      });
    }
  };

  app.post('/api/tutor', (req, res, next) => limiter.middleware(req, res, next), handleTutorTurn);
  app.post('/api/chat', (req, res, next) => limiter.middleware(req, res, next), handleTutorTurn);

  if (options.serveStatic !== false && process.env.NODE_ENV === 'production') {
    const clientDistDir = path.resolve(process.cwd(), 'dist');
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
