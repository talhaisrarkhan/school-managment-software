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
  options(@CurrentUser() user: AuthUser, @Param('res') res: string, @Query() query: Record<string, string>) {
    return this.resources.options(user, res, query);
  }

  @Get('r/:res')
  list(@CurrentUser() user: AuthUser, @Param('res') res: string, @Query() query: Record<string, string>) {
    return this.resources.list(user, res, query);
  }

  @Get('r/:res/:id')
  findOne(@CurrentUser() user: AuthUser, @Param('res') res: string, @Param('id', ParseIntPipe) id: number) {
    return this.resources.findOne(user, res, id);
  }

  @Post('r/:res')
  @HttpCode(201)
  create(@CurrentUser() user: AuthUser, @Param('res') res: string, @Body() body: Row) {
    return this.resources.create(user, res, body);
  }

  @Put('r/:res/:id')
  update(@CurrentUser() user: AuthUser, @Param('res') res: string, @Param('id', ParseIntPipe) id: number, @Body() body: Row) {
    return this.resources.update(user, res, id, body);
  }

  @Delete('r/:res/:id')
  remove(@CurrentUser() user: AuthUser, @Param('res') res: string, @Param('id', ParseIntPipe) id: number) {
    return this.resources.remove(user, res, id);
  }
}
