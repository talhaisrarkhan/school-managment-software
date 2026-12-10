import { Controller, Get, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { Public } from '../../common/decorators/public.decorator.js';
import { DatabaseService } from '../../database/database.service.js';
import { AccessService } from '../access/access.service.js';

const SPEC_FILE = path.join(import.meta.dirname, '..', '..', 'docs', 'openapi.yaml');

@Public()
@Controller()
export class HealthController {
  constructor(private readonly access: AccessService, private readonly db: DatabaseService) {}

  /** Liveness: the process answers. Used by the host's health check, so it never touches the database. */
  @SkipThrottle()
  @Get('health')
  health() {
    return { ok: true, app: 'Taleem360', time: new Date().toISOString() };
  }

  /** Readiness: the database answers too. For uptime monitors (503 while the database is unreachable). */
  @SkipThrottle()
  @Get('health/ready')
  async ready(@Res({ passthrough: true }) res: Response) {
    const started = Date.now();
    try {
      await this.db.get('SELECT 1 AS ok');
      return { ok: true, database: this.db.kind, latency_ms: Date.now() - started };
    } catch {
      res.status(503);
      return { ok: false, database: this.db.kind, error: 'Database unreachable' };
    }
  }

  /** The OpenAPI 3.1 contract of this API (also in the repository at apps/api/src/docs/openapi.yaml). */
  @Get('docs/openapi.yaml')
  openapi(@Res() res: Response) {
    if (!fs.existsSync(SPEC_FILE)) return res.status(404).json({ error: 'API specification not bundled in this build.' });
    res.type('application/yaml').send(fs.readFileSync(SPEC_FILE, 'utf8'));
  }

  @Get('docs')
  docs() {
    return { openapi: '/api/docs/openapi.yaml', guide: 'docs/03-design/api-design.md in the repository' };
  }

  /** Public platform identity for the sign-in page (never leaks tenant operational data). */
  @Get('public/school')
  async school() {
    return await this.access.schoolInfo(null);
  }
}
