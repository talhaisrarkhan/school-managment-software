import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { MANAGEMENT, type AuthUser } from '../../common/roles.js';
import type { Row } from '../../database/database.service.js';
import { ExamsService } from './exams.service.js';

@Controller()
export class ExamsController {
  constructor(private readonly exams: ExamsService) {}

  @Get('marks/subjects')
  async markSubjects(@CurrentUser() user: AuthUser, @Query('section_id') sectionId: string) {
    return await this.exams.markSubjects(user, sectionId);
  }

  @Get('marks/sheet')
  async markSheet(@CurrentUser() user: AuthUser, @Query() q: Record<string, string>) {
    return await this.exams.markSheet(user, q);
  }

  @Post('marks/sheet')
  @HttpCode(200)
  async saveMarks(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return await this.exams.saveMarks(user, body || {});
  }

  @Get('results')
  async results(@CurrentUser() user: AuthUser, @Query('exam_id') examId: string, @Query('section_id') sectionId: string) {
    return await this.exams.results(user, examId, sectionId);
  }

  @Get('results/card')
  async card(@CurrentUser() user: AuthUser, @Query('exam_id') examId: string, @Query('student_id') studentId: string) {
    return await this.exams.resultCard(user, examId, studentId);
  }

  @Get('results/sections')
  async sections(@CurrentUser() user: AuthUser) {
    return await this.exams.resultSections(user);
  }

  @Post('exams/:id/publish')
  @Roles(MANAGEMENT)
  @HttpCode(200)
  async publish(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() body: { publish?: unknown }) {
    return await this.exams.publish(user, id, body?.publish);
  }
}
