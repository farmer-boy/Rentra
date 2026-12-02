import { Module } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { FavoritesModule } from '../favorites/favorites.module';
import { ListingsModule } from '../listings/listings.module';
import { OptionalJwtAuthGuard } from '../properties/guards/optional-jwt-auth.guard';
import { RecommendationsController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { RecommendationEvaluationService } from './recommendation-evaluation.service';
import { RecommendationMlClient } from './recommendation-ml.client';
import { RecommendationMlService } from './recommendation-ml.service';

@Module({
  imports: [PrismaModule, AuthModule, FavoritesModule, ListingsModule],
  controllers: [RecommendationsController, AiController],
  providers: [
    RecommendationsService,
    RecommendationEvaluationService,
    RecommendationMlClient,
    RecommendationMlService,
    OptionalJwtAuthGuard,
    AiService,
  ],
  exports: [
    RecommendationsService,
    RecommendationEvaluationService,
    RecommendationMlService,
  ],
})
export class RecommendationsModule {}
