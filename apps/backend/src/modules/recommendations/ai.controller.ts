import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { JwtPayload } from '../../common/types/jwt-payload';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AiChatDraftDto,
  AiConsentDto,
  AiListingCopyDto,
  AiMaintenanceDto,
  AiRentGuidanceDto,
  AiSearchDto,
} from './ai.dto';
import { AiService } from './ai.service';

@ApiTags('local-ai')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('search/parse')
  @Roles('TENANT', 'LANDLORD', 'ADMIN')
  parseSearch(@Body() dto: AiSearchDto) {
    return this.ai.parseSearch(dto);
  }

  @Post('listing/copy')
  @Roles('LANDLORD', 'ADMIN')
  listingCopy(@CurrentUser() user: JwtPayload, @Body() dto: AiListingCopyDto) {
    return this.ai.listingCopy(user, dto);
  }

  @Post('listing/:id/scan')
  @Roles('TENANT', 'LANDLORD', 'ADMIN')
  scanListing(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: AiConsentDto,
  ) {
    return this.ai.scanListing(id, user, dto.consent);
  }

  @Post('rent/guidance')
  @Roles('TENANT', 'LANDLORD', 'ADMIN')
  rentGuidance(@Body() dto: AiRentGuidanceDto) {
    return this.ai.rentGuidance(dto);
  }

  @Post('recommendations')
  @Roles('TENANT', 'LANDLORD', 'ADMIN')
  recommendations(@CurrentUser() user: JwtPayload, @Body() dto: AiConsentDto) {
    return this.ai.personalizedRecommendations(user.sub, dto.consent);
  }

  @Post('agreement/:id/explain')
  @Roles('TENANT', 'LANDLORD')
  explainAgreement(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: AiConsentDto,
  ) {
    return this.ai.explainAgreement(id, user.sub, dto.consent);
  }

  @Post('chat/:id/draft')
  @Roles('TENANT', 'LANDLORD')
  draftReply(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: AiChatDraftDto,
  ) {
    return this.ai.draftReply(id, user, dto);
  }

  @Post('maintenance/triage')
  @Roles('TENANT', 'ADMIN')
  triageMaintenance(@Body() dto: AiMaintenanceDto) {
    return this.ai.triageMaintenance(dto);
  }

  @Post('reviews/summary')
  @Roles('TENANT', 'LANDLORD', 'ADMIN')
  reviewSummary(@CurrentUser() user: JwtPayload, @Body() dto: AiConsentDto) {
    return this.ai.summarizeReviews(user.sub, dto.consent);
  }

  @Post('admin/listing/:id/risk')
  @Roles('ADMIN')
  adminRisk(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: AiConsentDto,
  ) {
    return this.ai.fraudReview(id, user, dto.consent);
  }
}
