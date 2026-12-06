import { Module } from '@nestjs/common';
import { ConfigModule, type ConfigType } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { appConfig } from './config/app.config.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import { DatabaseModule } from './database/database.module.js';
import { AccessModule } from './modules/access/access.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AttendanceModule } from './modules/attendance/attendance.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CommunicationModule } from './modules/communication/communication.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { ExamsModule } from './modules/exams/exams.module.js';
import { FeesModule } from './modules/fees/fees.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { LibraryModule } from './modules/library/library.module.js';
import { PayrollModule } from './modules/payroll/payroll.module.js';
import { PlatformModule } from './modules/platform/platform.module.js';
import { PortalModule } from './modules/portal/portal.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { ResourcesModule } from './modules/resources/resources.module.js';
import { StudentsModule } from './modules/students/students.module.js';

/** Infrastructure shared by the API server and the seed script. */
export const CORE_IMPORTS = [
  ConfigModule.forRoot({ isGlobal: true, cache: true, load: [appConfig], envFilePath: ['.env'] }),
  DatabaseModule,
  AccessModule,
];

@Module({
  imports: [
    ...CORE_IMPORTS,
    JwtModule.registerAsync({
      global: true,
      inject: [appConfig.KEY],
      useFactory: (cfg: ConfigType<typeof appConfig>) => ({
        secret: cfg.jwtSecret,
        signOptions: { expiresIn: cfg.tokenTtl as any, algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    // Global rate limit per client: 300 requests a minute (sign-in has its own, stricter limit).
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    HealthModule,
    AuthModule,
    AdminModule,
    ResourcesModule,
    DashboardModule,
    StudentsModule,
    AttendanceModule,
    ExamsModule,
    FeesModule,
    PayrollModule,
    LibraryModule,
    CommunicationModule,
    PlatformModule,
    PortalModule,
    ReportsModule,
  ],
  providers: [
    // Order matters: rate limit → authenticate → authorise.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule {}
