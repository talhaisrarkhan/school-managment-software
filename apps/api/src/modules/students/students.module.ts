import { Module } from '@nestjs/common';
import { ResourcesModule } from '../resources/resources.module.js';
import { StudentsController } from './students.controller.js';
import { StudentsService } from './students.service.js';

@Module({ imports: [ResourcesModule], controllers: [StudentsController], providers: [StudentsService] })
export class StudentsModule {}
