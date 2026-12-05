import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../../common/roles.js';
import { PortalService } from './portal.service.js';

@Controller()
export class PortalController {
  constructor(private readonly portal: PortalService) {}

  @Get('portal/children')
  children(@CurrentUser() user: AuthUser) {
    return this.portal.children(user);
  }

  @Get('portal/:sid/overview')
  overview(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return this.portal.overview(user, sid);
  }

  @Get('portal/:sid/attendance')
  attendance(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number, @Query('month') month?: string) {
    return this.portal.attendance(user, sid, month);
  }

  @Get('portal/:sid/timetable')
  timetable(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return this.portal.timetable(user, sid);
  }

  @Get('portal/:sid/homework')
  homework(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return this.portal.homework(user, sid);
  }

  @Get('portal/:sid/results')
  results(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return this.portal.results(user, sid);
  }

  @Get('portal/:sid/fees')
  fees(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return this.portal.fees(user, sid);
  }

  @Get('portal/:sid/library')
  library(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return this.portal.library(user, sid);
  }

  @Get('portal/:sid/exams')
  exams(@CurrentUser() user: AuthUser, @Param('sid', ParseIntPipe) sid: number) {
    return this.portal.exams(user, sid);
  }

  @Get('me/timetable')
  myTimetable(@CurrentUser() user: AuthUser) {
    return this.portal.myTimetable(user);
  }

  @Get('me/attendance')
  myAttendance(@CurrentUser() user: AuthUser, @Query('month') month?: string) {
    return this.portal.myAttendance(user, month);
  }
}
