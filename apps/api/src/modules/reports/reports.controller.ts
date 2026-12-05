import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { MANAGEMENT, type AuthUser } from '../../common/roles.js';
import { ReportsService } from './reports.service.js';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('overview')
  @Roles(MANAGEMENT, 'accountant')
  overview(@CurrentUser() user: AuthUser) {
    return this.reports.overview(user);
  }
}
