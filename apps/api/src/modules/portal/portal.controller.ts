import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../../common/roles.js';
import { PortalService } from './portal.service.js';

@Controller()
export class PortalController {
  constructor(private readonly portal: PortalService) {}

  @Get('portal/children')
  async children(@CurrentUser() user: AuthUser) {
    return await this.portal.children(user);
  }

  @Get('portal/:sid/overview')
  async overview(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return await this.portal.overview(user, sid);
  }

  @Get('portal/:sid/attendance')
  async attendance(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number, @Query('month') month?: string) {
    return await this.portal.attendance(user, sid, month);
  }

  @Get('portal/:sid/timetable')
  async timetable(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return await this.portal.timetable(user, sid);
  }

  @Get('portal/:sid/homework')
  async homework(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return await this.portal.homework(user, sid);
  }

  @Get('portal/:sid/results')
  async results(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return await this.portal.results(user, sid);
  }

  @Get('portal/:sid/fees')
  async fees(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return await this.portal.fees(user, sid);
  }

  @Get('portal/:sid/library')
  async library(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return await this.portal.library(user, sid);
  }

  @Get('portal/:sid/exams')
  async exams(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return await this.portal.exams(user, sid);
  }

  @Get('me/timetable')
  async myTimetable(@CurrentUser() user: AuthUser) {
    return await this.portal.myTimetable(user);
  }

  @Get('me/attendance')
  async myAttendance(@CurrentUser() user: AuthUser, @Query('month') month?: string) {
    return await this.portal.myAttendance(user, month);
  }
}
