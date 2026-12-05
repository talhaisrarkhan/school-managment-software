import { Module } from '@nestjs/common';
import { ExamsController } from './exams.controller.js';
import { ExamsService } from './exams.service.js';
import { GradingService } from './grading.service.js';

@Module({ controllers: [ExamsController], providers: [ExamsService, GradingService], exports: [ExamsService] })
export class ExamsModule {}
