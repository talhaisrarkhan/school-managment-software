import { Body, Controller, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { MANAGEMENT, type AuthUser } from '../../common/roles.js';
import type { Row } from '../../database/database.service.js';
import { LibraryService } from './library.service.js';

@Controller('library')
@Roles(MANAGEMENT, 'librarian')
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Post('issue')
  @HttpCode(201)
  async issue(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return await this.library.issue(user, body || {});
  }

  @Post('return/:id')
  @HttpCode(200)
  async returnBook(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() body: { lost?: unknown }) {
    return await this.library.returnBook(user, id, !!body?.lost);
  }
}
