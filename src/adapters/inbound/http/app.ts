import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { createRouter } from './router.js';
import { errorHandler, notFoundHandler } from './error-handler.js';
import { requestId } from './middleware/request-id.middleware.js';
import { requestLogger } from './request-logger.middleware.js';
import { createGeneralRateLimiter } from './middleware/rate-limit.middleware.js';
import { noStore } from './middleware/no-store.middleware.js';
import { generateOpenApiDocument } from './openapi/spec.js';
import { AppDependencies } from './dependencies.js';
import { asyncHandler } from './async-handler.js';
import { config } from '../../../config.js';

export function createApp(deps: AppDependencies): Application {
  const app = express();

  app.set('trust proxy', config.trustProxy);
  app.set('etag', false);
  app.use(requestId());

  const corsOrigin: string | string[] =
    config.corsOrigin === '*' ? '*' : config.corsOrigin.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin: corsOrigin,
      exposedHeaders: ['X-Request-Id', 'ETag'],
      allowedHeaders: ['Content-Type', 'Authorization', 'If-Match', 'If-None-Match', 'X-Request-Id'],
    }),
  );

  app.use(helmet());
  app.use(requestLogger);
  app.use(express.json({ limit: config.bodyLimit }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'myfood-service', timestamp: new Date().toISOString() });
  });

  app.get('/health/ready', asyncHandler(async (_req, res) => {
    // An unexpected throw from the check counts as "not ready", not a 500.
    const ready = await deps.healthCheck.checkReadiness().catch(() => false);
    if (!ready) {
      res.status(503).json({
        status: 'error',
        service: 'myfood-service',
        timestamp: new Date().toISOString(),
      });
      return;
    }
    res.json({ status: 'ok', service: 'myfood-service', timestamp: new Date().toISOString() });
  }));

  app.use('/api/v1', noStore(), createGeneralRateLimiter(), createRouter(deps));

  if (config.docsEnabled) {
    app.get('/api/docs.json', createGeneralRateLimiter(), (_req, res) => {
      res.json(generateOpenApiDocument());
    });
    app.use(
      '/api/docs',
      createGeneralRateLimiter(),
      swaggerUi.serve,
      swaggerUi.setup(undefined, {
        swaggerOptions: { url: '/api/docs.json' },
      }),
    );
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
