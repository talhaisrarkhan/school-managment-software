import { Body, Controller, Get, HttpCode, Ip, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import type { AuthUser } from '../../common/roles.js';
import { changePasswordSchema, loginSchema, type ChangePasswordDto, type LoginDto } from './auth.schemas.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Stricter rate limit than the global one: 10 attempts per minute per client. */
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(@Body({ schema: loginSchema }) body: LoginDto, @Ip() ip: string) {
    return await this.auth.login(body, ip);
  }

  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    return await this.auth.me(user);
  }

  @Post('change-password')
  @HttpCode(200)
  async changePassword(@CurrentUser() user: AuthUser, @Body({ schema: changePasswordSchema }) body: ChangePasswordDto) {
    return await this.auth.changePassword(user, body);
  }

  @Post('logout-all')
  @HttpCode(200)
  async logoutAll(@CurrentUser() user: AuthUser) {
    return await this.auth.logoutAll(user);
  }
}
