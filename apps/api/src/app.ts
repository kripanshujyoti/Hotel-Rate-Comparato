import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import type { ApiErrorResponse } from '@staysmart/shared';
import { env } from './config/env';
import { ApiError } from './errors';
import { createApiRouter } from './routes';
import { healthRouter } from './routes/health';
import { supplierARouter, supplierBRouter } from './routes/suppliers';
import { temporalSearchService, type HotelSearchService } from './temporal/searchService';

export interface AppDependencies {
  searchService?: HotelSearchService;
}

export function createApp({ searchService = temporalSearchService }: AppDependencies = {}) {
  const app = express();

  app.use(
    cors({
      origin: env.corsOrigin,
    }),
  );
  app.use(express.json({ limit: '10kb' }));

  app.use('/health', healthRouter);
  app.use('/api', createApiRouter(searchService));
  app.use('/supplierA', supplierARouter);
  app.use('/supplierB', supplierBRouter);

  app.use((_req, res) => {
    const errorPayload: ApiErrorResponse = {
      error: {
        code: 'NOT_FOUND',
        message: 'Requested endpoint does not exist.',
      },
    };
    res.status(404).json(errorPayload);
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    void _next;

    if (err instanceof ApiError) {
      const errorPayload: ApiErrorResponse = {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      };
      res.status(err.statusCode).json(errorPayload);
      return;
    }

    // Errors from express.json() (bad JSON, body too large) carry their own 4xx status.
    const { status } = err as { status?: number };
    if (status && status >= 400 && status < 500) {
      const errorPayload: ApiErrorResponse = {
        error: { code: 'INVALID_REQUEST_BODY', message: 'The request body could not be read.' },
      };
      res.status(status).json(errorPayload);
      return;
    }

    console.error('[API Error]', err);
    const errorPayload: ApiErrorResponse = {
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: env.nodeEnv === 'production' ? 'Unexpected server error.' : err.message,
      },
    };
    res.status(500).json(errorPayload);
  });

  return app;
}
