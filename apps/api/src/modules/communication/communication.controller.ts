import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { MANAGEMENT, type AuthUser } from '../../common/roles.js';
import type { Row } from '../../database/database.service.js';
import { CommunicationService } from './communication.service.js';

@Controller()
export class CommunicationController {
  constructor(private readonly comm: CommunicationService) {}

  @Get('sms/preview')
  @Roles(MANAGEMENT, 'receptionist')
  smsPreview(@CurrentUser() user: AuthUser, @Query() q: Row) {
    return this.comm.smsPreview(user, q);
  }

  @Post('sms/send')
  @Roles(MANAGEMENT, 'receptionist')
  @HttpCode(200)
  sendSms(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return this.comm.sendSms(user, body || {});
  }

  @Get('notices/feed')
  notices(@CurrentUser() user: AuthUser) {
    return this.comm.noticeFeed(user);
  }

  @Get('leaves/mine')
  myLeaves(@CurrentUser() user: AuthUser) {
    return this.comm.myLeaves(user);
  }

  @Post('leaves')
  @HttpCode(201)
  applyLeave(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return this.comm.applyLeave(user, body || {});
  }

  @Get('leaves/all')
  @Roles(MANAGEMENT)
  allLeaves(@CurrentUser() user: AuthUser, @Query('status') status?: string) {
    return this.comm.allLeaves(user, status);
  }

  @Post('leaves/:id/review')
  @Roles(MANAGEMENT)
  @HttpCode(200)
  review(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() body: Row) {
    return this.comm.reviewLeave(user, id, body || {});
  }

  @Get('complaints/mine')
  myComplaints(@CurrentUser() user: AuthUser) {
    return this.comm.myComplaints(user);
  }

  @Post('complaints/mine')
  @HttpCode(201)
  fileComplaint(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return this.comm.fileComplaint(user, body || {});
  }
}
