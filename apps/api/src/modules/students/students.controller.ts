import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { MANAGEMENT, type AuthUser } from '../../common/roles.js';
import type { Row } from '../../database/database.service.js';
import { StudentsService } from './students.service.js';

@Controller()
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Post('admissions')
  @Roles(MANAGEMENT, 'receptionist')
  @HttpCode(201)
  async admit(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return await this.students.admit(user, body || {});
  }

  // Static paths are declared before ':id' routes so they are matched first.
  @Get('students/cards')
  @Roles(MANAGEMENT, 'receptionist', 'teacher')
  async cards(@CurrentUser() user: AuthUser, @Query('section_id') sectionId: string, @Query('exam_id') examId?: string) {
    return await this.students.cards(user, sectionId, examId);
  }

  @Post('students/promote')
  @Roles(MANAGEMENT)
  @HttpCode(200)
  async promote(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return await this.students.promote(user, body || {});
  }

  @Get('students/:id/profile')
  async profile(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return await this.students.profile(user, id);
  }

  @Post('certificates')
  @Roles(MANAGEMENT, 'receptionist')
  @HttpCode(201)
  async issueCertificate(@CurrentUser() user: AuthUser, @Body() body: Row) {
    return await this.students.issueCertificate(user, body || {});
  }

  @Get('certificates/:id/print')
  @Roles(MANAGEMENT, 'receptionist')
  async certificate(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return await this.students.certificate(user, id);
  }
}
