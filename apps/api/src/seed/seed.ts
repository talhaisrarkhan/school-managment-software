// Loads the demo campus.
//   npm run seed         → only on an empty database
//   npm run reset-demo   → wipes everything and reloads the demo
import { Logger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CORE_IMPORTS } from '../app.module.js';
import { DatabaseService } from '../database/database.service.js';
import { FeesService } from '../modules/fees/fees.service.js';
import { PayrollService } from '../modules/payroll/payroll.service.js';
import { seedDemoCampus } from './demo-campus.js';

@Module({ imports: CORE_IMPORTS, providers: [FeesService, PayrollService] })
class SeedModule {}

async function main() {
  const logger = new Logger('Seed');
  const app = await NestFactory.createApplicationContext(SeedModule, { logger: ['error', 'warn', 'log'] });
  try {
    const db = app.get(DatabaseService);
    if (db.get('SELECT 1 FROM users LIMIT 1')) {
      if (!process.argv.includes('--reset')) {
        logger.log('The database already has data. To wipe it and reload the demo, run: npm run reset-demo');
        return;
      }
      db.wipe();
    }
    logger.log('Seeding Taleem360 demo campus…');
    logger.log(seedDemoCampus(db, app.get(FeesService), app.get(PayrollService)));
  } finally {
    await app.close();
  }
}

await main();
