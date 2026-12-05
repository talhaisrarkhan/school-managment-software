import { Module } from '@nestjs/common';
import { ExamsModule } from '../exams/exams.module.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

@Module({ imports: [ExamsModule], controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
