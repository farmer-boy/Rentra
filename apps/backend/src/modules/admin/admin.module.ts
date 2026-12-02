import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { PrismaModule } from '../../common/prisma/prisma.module';
import { DisputesModule } from '../disputes/disputes.module';
import { AuditModule } from '../audit/audit.module';
import { RecommendationsModule } from '../recommendations/recommendations.module';
import { AdminAnalyticsService } from './admin-analytics.service';

@Module({
  imports: [PrismaModule, DisputesModule, AuditModule, RecommendationsModule],
  controllers: [AdminController],
  providers: [AdminService, AdminAnalyticsService],
})
export class AdminModule {}
