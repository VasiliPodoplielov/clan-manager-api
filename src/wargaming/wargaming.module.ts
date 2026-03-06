import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { WargamingService } from './wargaming.service';

@Module({
  imports: [HttpModule],
  providers: [WargamingService],
  exports: [WargamingService],
})
export class WargamingModule {}
