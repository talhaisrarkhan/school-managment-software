import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CASHIERS, FINANCE, type AuthUser } from '../../common/roles.js';
import type { Row } from '../../database/database.service.js';
import { PayrollService } from './payroll.service.js';

@Controller()
export class PayrollController {
  constructor(private readonly payroll: PayrollService) {}

  @Post('payroll/generate')
  @Roles(CASHIERS)
  @HttpCode(200)
  generate(@CurrentUser() user: AuthUser, @Body() body: { month?: string }) {
    return this.payroll.generate(body?.month, user);
  }

  @Get('payroll')
  @Roles(FINANCE)
  list(@CurrentUser() user: AuthUser, @Query('month') month?: string) {
    return this.payroll.list(user, month);
  }

  @Put('payroll/:id')
  @Roles(CASHIERS)
  update(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() body: Row) {
    return this.payroll.update(user, id, body || {});
  }

  @Post('payroll/pay-all')
  @Roles(CASHIERS)
  @HttpCode(200)
  payAll(@CurrentUser() user: AuthUser, @Body() body: { month?: string; method?: string }) {
    return this.payroll.payAll(user, body?.month, body?.method || undefined);
  }

  @Post('payroll/:id/pay')
  @Roles(CASHIERS)
  @HttpCode(200)
  pay(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() body: { method?: string; paid_on?: string }) {
    return this.payroll.pay(user, id, body?.method || undefined, body?.paid_on || undefined);
  }

  @Get('payroll/:id/slip')
  slip(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.payroll.slip(user, id);
  }

  @Get('me/payslips')
  myPayslips(@CurrentUser() user: AuthUser) {
    return this.payroll.myPayslips(user);
  }
}
