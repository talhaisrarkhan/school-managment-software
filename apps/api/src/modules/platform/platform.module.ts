import { Module } from '@nestjs/common';
import { PlatformController } from './platform.controller.js';
import { DirectoryService } from './directory.service.js';
import { PlatformService } from './platform.service.js';

@Module({
  controllers: [PlatformController],
  providers: [PlatformService, DirectoryService],
  exports: [PlatformService],
})
export class PlatformModule {}
