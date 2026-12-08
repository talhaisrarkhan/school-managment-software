import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { MANAGEMENT, type AuthUser } from '../../common/roles.js';
import type { Row } from '../../database/database.service.js';
import { AttendanceService } from './attendance.service.js';

/** Section access (own classes for teachers) is enforced inside the service. */
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get('sheet')
  async sheet(@CurrentUser() user: AuthUser, @Query('section_id') sectionId: string, @Query('date') date?: string) {
    return await this.attendance.sheet(user, sectionId, date);
  }

  @Post('sheet')
  @HttpCode(200)
  async saveSheet(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return await this.attendance.saveSheet(user, body || {});
  }

  @Get('report')
  async report(@CurrentUser() user: AuthUser, @Query('section_id') sectionId: string, @Query('month') month?: string) {
    return await this.attendance.report(user, sectionId, month);
  }

  @Get('staff')
  @Roles(MANAGEMENT)
  async staff(@CurrentUser() user: AuthUser, @Query('date') date?: string) {
    return await this.attendance.staffSheet(user, date);
  }

  @Post('staff')
  @Roles(MANAGEMENT)
  @HttpCode(200)
  async saveStaff(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return await this.attendance.saveStaffSheet(user, body || {});
  }
}
