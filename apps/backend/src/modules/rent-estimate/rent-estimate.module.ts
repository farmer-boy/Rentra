import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { RentEstimateController } from './rent-estimate.controller';
import { RentEstimateService } from './rent-estimate.service';

@Module({
  imports: [HttpModule],
  controllers: [RentEstimateController],
  providers: [RentEstimateService],
  exports: [RentEstimateService],
})
export class RentEstimateModule {}
