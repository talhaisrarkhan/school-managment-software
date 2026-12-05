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
  markSubjects(@CurrentUser() user: AuthUser, @Query('section_id') sectionId: string) {
    return this.exams.markSubjects(user, sectionId);
  }

  @Get('marks/sheet')
  markSheet(@CurrentUser() user: AuthUser, @Query() q: Record<string, string>) {
    return this.exams.markSheet(user, q);
  }

  @Post('marks/sheet')
  @HttpCode(200)
  saveMarks(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return this.exams.saveMarks(user, body || {});
  }

  @Get('results')
  results(@CurrentUser() user: AuthUser, @Query('exam_id') examId: string, @Query('section_id') sectionId: string) {
    return this.exams.results(user, examId, sectionId);
  }

  @Get('results/card')
  card(@CurrentUser() user: AuthUser, @Query('exam_id') examId: string, @Query('student_id') studentId: string) {
    return this.exams.resultCard(user, examId, studentId);
  }

  @Get('results/sections')
  sections(@CurrentUser() user: AuthUser) {
    return this.exams.resultSections(user);
  }

  @Post('exams/:id/publish')
  @Roles(MANAGEMENT)
  @HttpCode(200)
  publish(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() body: { publish?: unknown }) {
    return this.exams.publish(user, id, body?.publish);
  }
}
