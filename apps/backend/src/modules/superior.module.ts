import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma/prisma.module';
import { SuperiorController } from './superior.controller';
import { SuperiorService } from './superior.service';

@Module({
  imports: [PrismaModule],
  controllers: [SuperiorController],
  providers: [SuperiorService],
})
export class SuperiorModule {}
