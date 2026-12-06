import { Logger } from '@nestjs/common';
import os from 'node:os';
import { createApp } from './app.factory.js';
import { DatabaseService } from './database/database.service.js';

async function bootstrap() {
  const { app, cfg } = await createApp();
  const logger = new Logger('Ilmora');
  app.enableShutdownHooks();

  await app.listen(cfg.port, cfg.host);

  if (!app.get(DatabaseService).get('SELECT 1 FROM users LIMIT 1')) {
    logger.warn('Database is empty — run "npm run bootstrap" to create the initial Superadmin account.');
  }
  logger.log(`API ready on http://${cfg.host === '0.0.0.0' ? 'localhost' : cfg.host}:${cfg.port}/api`);
  if (cfg.host === '0.0.0.0') {
    for (const addrs of Object.values(os.networkInterfaces())) {
      for (const a of addrs || []) if (a.family === 'IPv4' && !a.internal) logger.log(`Network: http://${a.address}:${cfg.port} (use this in the mobile app)`);
    }
  }
}

await bootstrap();
