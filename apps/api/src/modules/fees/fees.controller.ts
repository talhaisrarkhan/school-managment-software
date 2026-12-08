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
  async generate(@CurrentUser() user: AuthUser, @Body() body: GenerateChallansInput) {
    return await this.fees.generateChallans(body || ({} as GenerateChallansInput), user);
  }

  @Get('generate/preview')
  @Roles(CASHIERS)
  async preview(@CurrentUser() user: AuthUser, @Query() q: Record<string, string>) {
    return await this.fees.previewGeneration(user, q);
  }

  @Get('invoices')
  @Roles(FINANCE)
  async invoices(@CurrentUser() user: AuthUser, @Query() q: Record<string, string>) {
    return await this.fees.listInvoices(user, q);
  }

  @Get('invoices/:id')
  async invoice(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return await this.fees.invoiceFor(user, id);
  }

  @Post('invoices/:id/pay')
  @Roles(CASHIERS)
  @HttpCode(200)
  async pay(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body({ schema: paymentSchema }) body: z.infer<typeof paymentSchema>) {
    const out = await this.fees.recordPayment(id, body, user);
    return { ...out, ...await this.fees.invoiceDetail(user, id) };
  }

  @Post('invoices/:id/cancel')
  @Roles(CASHIERS)
  @HttpCode(200)
  async cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return await this.fees.cancelInvoice(user, id);
  }

  @Get('receipt/:receiptNo')
  async receipt(@CurrentUser() user: AuthUser, @Param('receiptNo') receiptNo: string) {
    return await this.fees.receipt(user, receiptNo);
  }

  @Get('defaulters')
  @Roles(FINANCE, 'receptionist')
  async defaulters(@CurrentUser() user: AuthUser, @Query() q: Record<string, string>) {
    return await this.fees.defaulters(user, q);
  }

  @Post('defaulters/remind')
  @Roles(CASHIERS)
  @HttpCode(200)
  async remind(@CurrentUser() user: AuthUser, @Body() body: { class_id?: unknown }) {
    return await this.fees.remindDefaulters(user, body?.class_id);
  }

  @Get('collection')
  @Roles(FINANCE)
  async collection(@CurrentUser() user: AuthUser, @Query() q: Record<string, string>) {
    return await this.fees.collection(user, q);
  }

  @Get('summary')
  @Roles(FINANCE)
  async summary(@CurrentUser() user: AuthUser, @Query() q: Record<string, string>) {
    return await this.fees.summary(user, q);
  }
}
