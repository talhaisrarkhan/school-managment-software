import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CASHIERS, FINANCE, type AuthUser } from '../../common/roles.js';
import type { Row } from '../../database/database.service.js';
import { z } from 'zod';
import { PAYMENT_METHODS } from '../fees/fees.constants.js';
import { PayrollService } from './payroll.service.js';

const method = z.enum(PAYMENT_METHODS as [string, ...string[]], { error: 'Choose a valid payment method.' }).optional();
const paySchema = z.object({ method, paid_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date.').or(z.literal('')).optional().transform((v) => v || undefined) });
const payAllSchema = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/, 'Choose the month.'), method });

@Controller()
export class PayrollController {
  constructor(private readonly payroll: PayrollService) {}

  @Post('payroll/generate')
  @Roles(CASHIERS)
  @HttpCode(200)
  async generate(@CurrentUser() user: AuthUser, @Body() body: { month?: string }) {
    return await this.payroll.generate(body?.month, user);
  }

  @Get('payroll')
  @Roles(FINANCE)
  async list(@CurrentUser() user: AuthUser, @Query('month') month?: string) {
    return await this.payroll.list(user, month);
  }

  @Put('payroll/:id')
  @Roles(CASHIERS)
  async update(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() body: Row) {
    return await this.payroll.update(user, id, body || {});
  }

  @Post('payroll/pay-all')
  @Roles(CASHIERS)
  @HttpCode(200)
  async payAll(@CurrentUser() user: AuthUser, @Body({ schema: payAllSchema }) body: z.infer<typeof payAllSchema>) {
    return await this.payroll.payAll(user, body.month, body.method);
  }

  @Post('payroll/:id/pay')
  @Roles(CASHIERS)
  @HttpCode(200)
  async pay(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body({ schema: paySchema }) body: z.infer<typeof paySchema>) {
    return await this.payroll.pay(user, id, body.method, body.paid_on);
  }

  @Get('payroll/:id/slip')
  async slip(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return await this.payroll.slip(user, id);
  }

  @Get('me/payslips')
  async myPayslips(@CurrentUser() user: AuthUser) {
    return await this.payroll.myPayslips(user);
  }
}
