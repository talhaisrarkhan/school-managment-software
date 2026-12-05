import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { LoginAttemptsService } from './login-attempts.service.js';

@Module({ controllers: [AuthController], providers: [AuthService, LoginAttemptsService] })
export class AuthModule {}
