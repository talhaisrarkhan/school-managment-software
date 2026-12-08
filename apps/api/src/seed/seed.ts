// Clean production bootstrap: creates the initial Superadmin account without any dummy or demo data.
// Usage:
//   BOOTSTRAP_SUPERADMIN_USERNAME=superadmin BOOTSTRAP_SUPERADMIN_PASSWORD=<secret> npm run bootstrap
import { Logger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CORE_IMPORTS } from '../app.module.js';
import { DatabaseService } from '../database/database.service.js';
import { hashPassword, randomPassword } from '../common/utils/passwords.js';

@Module({ imports: CORE_IMPORTS })
class BootstrapModule {}

async function main() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.createApplicationContext(BootstrapModule, { logger: ['error', 'warn', 'log'] });
  try {
    const db = app.get(DatabaseService);
    const existing = await db.get("SELECT id, username FROM users WHERE role = 'superadmin' LIMIT 1");
    if (existing) {
      if (process.argv.includes('--reset-password') && process.env.BOOTSTRAP_SUPERADMIN_PASSWORD) {
        const pw = process.env.BOOTSTRAP_SUPERADMIN_PASSWORD;
        if (pw.length < 6) throw new Error('BOOTSTRAP_SUPERADMIN_PASSWORD must be at least 6 characters.');
        await db.run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(pw), existing.id);
        logger.log(`Updated password for Superadmin "${existing.username}".`);
      } else {
        logger.log(`Superadmin "${existing.username}" already exists. Nothing to do.`);
      }
      return;
    }

    const username = (process.env.BOOTSTRAP_SUPERADMIN_USERNAME || 'superadmin').trim().toLowerCase();
    const generated = !process.env.BOOTSTRAP_SUPERADMIN_PASSWORD;
    const password = process.env.BOOTSTRAP_SUPERADMIN_PASSWORD || `${randomPassword()}@${randomPassword().slice(0, 4)}`;
    if (password.length < 6) throw new Error('BOOTSTRAP_SUPERADMIN_PASSWORD must be at least 6 characters.');

    await db.insert('users', {
      username,
      password_hash: hashPassword(password),
      role: 'superadmin',
      full_name: process.env.BOOTSTRAP_SUPERADMIN_NAME?.trim() || 'Platform Superadmin',
      email: process.env.BOOTSTRAP_SUPERADMIN_EMAIL?.trim() || null,
      active: 1,
    });

    logger.log(`Created Superadmin account "${username}".`);
    if (generated) {
      logger.warn(`Generated initial password (store securely and change after sign-in): ${password}`);
    }
  } finally {
    await app.close();
  }
}

await main();
