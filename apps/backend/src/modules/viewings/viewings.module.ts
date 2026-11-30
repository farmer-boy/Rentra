import { Module } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { ViewingsController } from './viewings.controller';
import { ViewingsService } from './viewings.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [ViewingsController],
  providers: [ViewingsService],
})
export class ViewingsModule {}
