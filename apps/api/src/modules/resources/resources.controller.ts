import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../../common/roles.js';
import type { Row } from '../../database/database.service.js';
import { ResourcesService } from './resources.service.js';

/** Generic module endpoints: /api/meta, /api/options/:res and /api/r/:res[/:id]. */
@Controller()
export class ResourcesController {
  constructor(private readonly resources: ResourcesService) {}

  @Get('meta')
  meta(@CurrentUser() user: AuthUser) {
    return this.resources.meta(user);
  }

  @Get('options/:res')
  async options(@CurrentUser() user: AuthUser, @Param('res') res: string, @Query() query: Record<string, string>) {
    return await this.resources.options(user, res, query);
  }

  @Get('r/:res')
  async list(@CurrentUser() user: AuthUser, @Param('res') res: string, @Query() query: Record<string, string>) {
    return await this.resources.list(user, res, query);
  }

  @Get('r/:res/:id')
  async findOne(@CurrentUser() user: AuthUser, @Param('res') res: string, @Param('id', ParseIntPipe) id: number) {
    return await this.resources.findOne(user, res, id);
  }

  @Post('r/:res')
  @HttpCode(201)
  async create(@CurrentUser() user: AuthUser, @Param('res') res: string, @Body() body: Row) {
    return await this.resources.create(user, res, body);
  }

  @Put('r/:res/:id')
  async update(@CurrentUser() user: AuthUser, @Param('res') res: string, @Param('id', ParseIntPipe) id: number, @Body() body: Row) {
    return await this.resources.update(user, res, id, body);
  }

  @Delete('r/:res/:id')
  async remove(@CurrentUser() user: AuthUser, @Param('res') res: string, @Param('id', ParseIntPipe) id: number) {
    return await this.resources.remove(user, res, id);
  }
}
