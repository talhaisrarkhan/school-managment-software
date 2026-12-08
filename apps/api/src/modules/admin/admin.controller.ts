import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Put, Res } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { MANAGEMENT, type AuthUser } from '../../common/roles.js';
import type { Row } from '../../database/database.service.js';
import { AdminService, type LoginType } from './admin.service.js';

const generateSchema = z.object({ type: z.enum(['students', 'parents', 'staff'], { error: 'type must be students, parents or staff' }) });
const resetSchema = z.object({ password: z.string().max(200).optional() }).optional();

@Controller()
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('settings')
  @Roles(MANAGEMENT, 'accountant')
  async settings(@CurrentUser() user: AuthUser) {
    return await this.admin.getSettings(user);
  }

  @Put('settings')
  @Roles('admin')
  async updateSettings(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return await this.admin.updateSettings(user, body || {});
  }

  @Post('users/:id/reset-password')
  @Roles('admin')
  @HttpCode(200)
  async resetPassword(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body({ schema: resetSchema }) body?: { password?: string }) {
    return await this.admin.resetPassword(user, id, body?.password);
  }

  @Post('users/generate')
  @Roles('admin')
  @HttpCode(200)
  async generate(@CurrentUser() user: AuthUser, @Body({ schema: generateSchema }) body: { type: LoginType }) {
    return await this.admin.generateLogins(user, body.type);
  }

  @Get('admin/backup')
  @Roles('superadmin')
  async backup(@CurrentUser() user: AuthUser, @Res() res: Response) {
    const { data, name } = await this.admin.createBackup(user);
    res.set({ 'Content-Type': 'application/gzip', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' });
    res.send(data);
  }
}
