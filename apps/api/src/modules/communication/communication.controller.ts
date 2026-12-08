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
  async smsPreview(@CurrentUser() user: AuthUser, @Query() q: Row) {
    return await this.comm.smsPreview(user, q);
  }

  @Post('sms/send')
  @Roles(MANAGEMENT, 'receptionist')
  @HttpCode(200)
  async sendSms(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return await this.comm.sendSms(user, body || {});
  }

  @Get('notices/feed')
  async notices(@CurrentUser() user: AuthUser) {
    return await this.comm.noticeFeed(user);
  }

  @Get('leaves/mine')
  async myLeaves(@CurrentUser() user: AuthUser) {
    return await this.comm.myLeaves(user);
  }

  @Post('leaves')
  @HttpCode(201)
  async applyLeave(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return await this.comm.applyLeave(user, body || {});
  }

  @Get('leaves/all')
  @Roles(MANAGEMENT)
  async allLeaves(@CurrentUser() user: AuthUser, @Query('status') status?: string) {
    return await this.comm.allLeaves(user, status);
  }

  @Post('leaves/:id/review')
  @Roles(MANAGEMENT)
  @HttpCode(200)
  async review(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() body: Row) {
    return await this.comm.reviewLeave(user, id, body || {});
  }

  @Get('complaints/mine')
  async myComplaints(@CurrentUser() user: AuthUser) {
    return await this.comm.myComplaints(user);
  }

  @Post('complaints/mine')
  @HttpCode(201)
  async fileComplaint(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return await this.comm.fileComplaint(user, body || {});
  }
}
