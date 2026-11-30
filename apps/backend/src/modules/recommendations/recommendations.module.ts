import { Module } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { OptionalJwtAuthGuard } from '../properties/guards/optional-jwt-auth.guard';
import { RecommendationsController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [RecommendationsController, AiController],
  providers: [RecommendationsService, OptionalJwtAuthGuard, AiService],
  exports: [RecommendationsService],
})
export class RecommendationsModule {}
