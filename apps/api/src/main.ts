import { Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import os from 'node:os';
import { AppModule } from './app.module.js';
import { schemaValidationPipe } from './common/validation.js';
import { appConfig } from './config/app.config.js';
import { DatabaseService } from './database/database.service.js';

// Origins of the Capacitor iOS / Android shells. Browsers reach the API through the Next.js proxy (same origin).
const NATIVE_ORIGINS = ['capacitor://localhost', 'http://localhost', 'https://localhost', 'ionic://localhost'];

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  const cfg = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);
  const logger = new Logger('Taleem360');

  app.disable('x-powered-by');
  // Trust X-Forwarded-For only from the local Next.js proxy, so per-IP limits see the real client.
  app.set('trust proxy', 'loopback');
  app.useBodyParser('json', { limit: '2mb' });
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.enableCors({
    origin: [...cfg.corsOrigins, ...NATIVE_ORIGINS],
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Accept'],
    maxAge: 600,
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(schemaValidationPipe);
  app.enableShutdownHooks();

  await app.listen(cfg.port, cfg.host);

  if (!app.get(DatabaseService).get('SELECT 1 FROM users LIMIT 1')) {
    logger.warn('Database is empty — run "npm run seed" to load the demo campus and logins.');
  }
  logger.log(`API ready on http://${cfg.host === '0.0.0.0' ? 'localhost' : cfg.host}:${cfg.port}/api`);
  if (cfg.host === '0.0.0.0') {
    for (const addrs of Object.values(os.networkInterfaces())) {
      for (const a of addrs || []) if (a.family === 'IPv4' && !a.internal) logger.log(`Network: http://${a.address}:${cfg.port} (use this in the mobile app)`);
    }
  }
}

await bootstrap();
