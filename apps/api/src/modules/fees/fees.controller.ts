import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CASHIERS, FINANCE, type AuthUser } from '../../common/roles.js';
import { FeesService, type GenerateChallansInput } from './fees.service.js';

const paymentSchema = z.object({
  amount: z.coerce.number().optional().nullable(),
  method: z.string().max(40).optional(),
  reference: z.string().max(120).optional().nullable(),
  paid_on: z.string().max(10).optional(),
  waive_fine: z.unknown().optional().transform((v) => !!v),
});

@Controller('fees')
export class FeesController {
  constructor(private readonly fees: FeesService) {}

  @Post('generate')
  @Roles(CASHIERS)
  @HttpCode(200)
  generate(@CurrentUser() user: AuthUser, @Body() body: GenerateChallansInput) {
    return this.fees.generateChallans(body || ({} as GenerateChallansInput), user);
  }

  @Get('generate/preview')
  @Roles(CASHIERS)
  preview(@Query() q: Record<string, string>) {
    return this.fees.previewGeneration(q);
  }

  @Get('invoices')
  @Roles(FINANCE)
  invoices(@Query() q: Record<string, string>) {
    return this.fees.listInvoices(q);
  }

  @Get('invoices/:id')
  invoice(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.fees.invoiceFor(user, id);
  }

  @Post('invoices/:id/pay')
  @Roles(CASHIERS)
  @HttpCode(200)
  pay(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body({ schema: paymentSchema }) body: z.infer<typeof paymentSchema>) {
    const out = this.fees.recordPayment(id, body, user);
    return { ...out, ...this.fees.invoiceDetail(id) };
  }

  @Post('invoices/:id/cancel')
  @Roles(CASHIERS)
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.fees.cancelInvoice(user, id);
  }

  @Get('receipt/:receiptNo')
  receipt(@CurrentUser() user: AuthUser, @Param('receiptNo') receiptNo: string) {
    return this.fees.receipt(user, receiptNo);
  }

  @Get('defaulters')
  @Roles(FINANCE, 'receptionist')
  defaulters(@Query() q: Record<string, string>) {
    return this.fees.defaulters(q);
  }

  @Post('defaulters/remind')
  @Roles(CASHIERS)
  @HttpCode(200)
  remind(@CurrentUser() user: AuthUser, @Body() body: { class_id?: unknown }) {
    return this.fees.remindDefaulters(user, body?.class_id);
  }

  @Get('collection')
  @Roles(FINANCE)
  collection(@Query() q: Record<string, string>) {
    return this.fees.collection(q);
  }

  @Get('summary')
  @Roles(FINANCE)
  summary(@Query() q: Record<string, string>) {
    return this.fees.summary(q);
  }
}
