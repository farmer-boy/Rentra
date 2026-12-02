import { Module } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma/prisma.module';
import { RentEstimateController } from './rent-estimate.controller';
import { RentEstimateService } from './rent-estimate.service';

@Module({
  imports: [PrismaModule],
  controllers: [RentEstimateController],
  providers: [RentEstimateService],
  exports: [RentEstimateService],
})
export class RentEstimateModule {}
