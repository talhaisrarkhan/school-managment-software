import { Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { requestContextMiddleware } from './common/request-context.js';
import { schemaValidationPipe } from './common/validation.js';
import { appConfig } from './config/app.config.js';

// Origins of the Capacitor iOS / Android shells. Browsers reach the API through the Next.js proxy (same origin).
const NATIVE_ORIGINS = ['capacitor://localhost', 'http://localhost', 'https://localhost', 'ionic://localhost'];

/** Builds the configured HTTP application (used by main.ts and the e2e tests). */
export async function createApp(options: { logger?: false | Logger } = {}) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false, ...(options.logger === false ? { logger: false } : {}) });
  const cfg = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);

  app.disable('x-powered-by');
  // Trust X-Forwarded-For only from known proxies (TRUST_PROXY), so per-IP limits see the real client.
  app.set('trust proxy', cfg.trustProxy);
  app.use(requestContextMiddleware);
  app.useBodyParser('json', { limit: '2mb' });
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.enableCors({
    origin: [...cfg.corsOrigins, ...NATIVE_ORIGINS],
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Accept', 'Idempotency-Key', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 600,
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(schemaValidationPipe);
  return { app, cfg };
}
