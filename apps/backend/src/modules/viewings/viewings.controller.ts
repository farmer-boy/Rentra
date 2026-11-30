import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/types/jwt-payload';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ViewingsService } from './viewings.service';

@ApiTags('viewings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('viewings')
export class ViewingsController {
  constructor(private readonly service: ViewingsService) {}
  @Get('my') list(@CurrentUser() user: JwtPayload) {
    return this.service.list(user.sub);
  }
  @Post() create(
    @CurrentUser() user: JwtPayload,
    @Body() body: { listingId: string; scheduledAt: string; note?: string },
  ) {
    return this.service.create(user.sub, body);
  }
  @Patch(':id/respond') respond(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: { status: 'CONFIRMED' | 'DECLINED'; note?: string },
  ) {
    return this.service.respond(user.sub, id, body);
  }
  @Patch(':id/cancel') cancel(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.service.cancel(user.sub, id);
  }
}
