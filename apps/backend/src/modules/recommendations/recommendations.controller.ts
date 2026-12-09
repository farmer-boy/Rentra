import {
  Body,
  Delete,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/types/jwt-payload';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../properties/guards/optional-jwt-auth.guard';
import { RecommendationQueryDto } from './dto/recommendation-query.dto';
import { RecommendationInteractionDto } from './dto/recommendation-interaction.dto';
import { RecommendationInteractionsQueryDto } from './dto/recommendation-interactions-query.dto';
import { RecommendationsService } from './recommendations.service';

@ApiTags('recommendations')
@Controller('recommendations')
export class RecommendationsController {
  constructor(
    private readonly recommendationsService: RecommendationsService,
  ) {}

  @Get('preferences')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Analyze the signed-in user's recent property search preferences",
  })
  getPreferences(@CurrentUser() user: JwtPayload) {
    return this.recommendationsService.getPreferences(user.sub);
  }

  @Get('interactions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Get the signed-in user's property interaction history",
  })
  getInteractions(
    @CurrentUser() user: JwtPayload,
    @Query() query: RecommendationInteractionsQueryDto,
  ) {
    return this.recommendationsService.getInteractionHistory(
      user.sub,
      query.limit,
    );
  }

  @Post(':listingId/interactions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Record authenticated recommendation feedback' })
  recordInteraction(
    @CurrentUser() user: JwtPayload,
    @Param('listingId') listingId: string,
    @Body() body: RecommendationInteractionDto,
  ) {
    return this.recommendationsService.recordInteraction(
      user.sub,
      listingId,
      body.type,
    );
  }

  @Delete(':listingId/interactions/feedback')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Clear the signed-in user's feedback for a listing",
  })
  clearFeedback(
    @CurrentUser() user: JwtPayload,
    @Param('listingId') listingId: string,
  ) {
    return this.recommendationsService.clearFeedback(user.sub, listingId);
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get rule-based property recommendations' })
  getRecommendations(
    @Query() query: RecommendationQueryDto,
    @CurrentUser() user?: JwtPayload,
  ) {
    return this.recommendationsService.findAll(query, user?.sub);
  }
}
