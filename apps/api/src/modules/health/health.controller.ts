import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator.js';
import { AccessService } from '../access/access.service.js';

@Public()
@Controller()
export class HealthController {
  constructor(private readonly access: AccessService) {}

  @SkipThrottle()
  @Get('health')
  health() {
    return { ok: true, app: 'Taleem360', time: new Date().toISOString() };
  }

  /** Public platform identity for the sign-in page (never leaks tenant operational data). */
  @Get('public/school')
  async school() {
    return await this.access.schoolInfo(null);
  }
}
