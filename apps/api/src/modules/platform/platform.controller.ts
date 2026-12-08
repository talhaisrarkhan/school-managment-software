import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { MANAGEMENT, type AuthUser } from '../../common/roles.js';
import {
  contactSchoolSchema,
  createSchoolSchema,
  registerSchoolSchema,
  rejectSchoolSchema,
  updateInquiryStatusSchema,
  updateSchoolSchema,
  type ContactSchoolDto,
  type CreateSchoolDto,
  type RegisterSchoolDto,
  type RejectSchoolDto,
  type UpdateInquiryStatusDto,
  type UpdateSchoolDto,
} from './platform.schemas.js';
import { PlatformService } from './platform.service.js';

@Controller()
export class PlatformController {
  constructor(private readonly platform: PlatformService) {}

  // ──────────── Public Marketplace & School Signup ────────────

  @Public()
  @Get('public/marketplace')
  async marketplace(@Query() query: { city?: string; type?: string; q?: string; featured?: string }) {
    return await this.platform.marketplace(query);
  }

  @Public()
  @Get('public/marketplace/:slugOrId')
  async publicDetail(@Param('slugOrId') slugOrId: string) {
    return await this.platform.publicSchoolDetail(slugOrId);
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('public/marketplace/:id/contact')
  @HttpCode(201)
  async contact(@Param('id', ParseIntPipe) id: number, @Body({ schema: contactSchoolSchema }) body: ContactSchoolDto) {
    return await this.platform.contactSchool(id, body);
  }

  @Public()
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post('public/schools/register')
  @HttpCode(201)
  async register(@Body({ schema: registerSchoolSchema }) body: RegisterSchoolDto) {
    return await this.platform.registerSchool(body);
  }

  // ──────────── Superadmin Portal ────────────

  @Get('superadmin/dashboard')
  @Roles('superadmin')
  async dashboard() {
    return await this.platform.dashboard();
  }

  @Get('superadmin/reports')
  @Roles('superadmin')
  async reports() {
    return await this.platform.reports();
  }

  @Get('superadmin/schools')
  @Roles('superadmin')
  async listSchools(@Query() query: { status?: string; city?: string; type?: string; q?: string }) {
    return await this.platform.listSchools(query);
  }

  @Get('superadmin/schools/:id')
  @Roles('superadmin')
  async getSchool(@Param('id', ParseIntPipe) id: number) {
    return await this.platform.getSchool(id);
  }

  @Post('superadmin/schools')
  @Roles('superadmin')
  async createSchool(@CurrentUser() user: AuthUser, @Body({ schema: createSchoolSchema }) body: CreateSchoolDto) {
    return await this.platform.createSchool(user, body);
  }

  @Put('superadmin/schools/:id')
  @Roles('superadmin')
  async updateSchool(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateSchoolSchema }) body: UpdateSchoolDto,
  ) {
    return await this.platform.updateSchool(user, id, body);
  }

  @Post('superadmin/schools/:id/approve')
  @Roles('superadmin')
  @HttpCode(200)
  async approveSchool(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return await this.platform.approveSchool(user, id);
  }

  @Post('superadmin/schools/:id/reject')
  @Roles('superadmin')
  @HttpCode(200)
  async rejectSchool(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: rejectSchoolSchema }) body: RejectSchoolDto,
  ) {
    return await this.platform.rejectSchool(user, id, body.reason);
  }

  @Delete('superadmin/schools/:id')
  @Roles('superadmin')
  async deleteSchool(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return await this.platform.deleteSchool(user, id);
  }

  @Get('superadmin/inquiries')
  @Roles('superadmin')
  async listInquiries(@Query() query: { status?: string; school_id?: string; q?: string }) {
    return await this.platform.listInquiries(query);
  }

  @Put('superadmin/inquiries/:id')
  @Roles('superadmin')
  async updateInquiry(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateInquiryStatusSchema }) body: UpdateInquiryStatusDto,
  ) {
    return await this.platform.updateInquiryStatus(user, id, body.status);
  }

  // ──────────── School-level Marketplace Inquiries ────────────

  @Get('school-inquiries')
  @Roles(MANAGEMENT, 'receptionist')
  async schoolInquiries(@CurrentUser() user: AuthUser, @Query() query: { status?: string; q?: string }) {
    return await this.platform.listSchoolInquiries(user, query);
  }

  @Put('school-inquiries/:id')
  @Roles(MANAGEMENT, 'receptionist')
  async updateSchoolInquiry(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateInquiryStatusSchema }) body: UpdateInquiryStatusDto,
  ) {
    return await this.platform.updateSchoolInquiryStatus(user, id, body.status);
  }
}
