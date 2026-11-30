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
import { DepositLedgerService } from './deposit-ledger.service';

@ApiTags('deposit-ledger')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('deposit-ledger')
export class DepositLedgerController {
  constructor(private readonly service: DepositLedgerService) {}
  @Get('agreements/:agreementId') list(
    @CurrentUser() user: JwtPayload,
    @Param('agreementId') agreementId: string,
  ) {
    return this.service.list(user.sub, agreementId);
  }
  @Post('agreements/:agreementId') add(
    @CurrentUser() user: JwtPayload,
    @Param('agreementId') agreementId: string,
    @Body()
    body: {
      type: 'DEPOSIT_RECEIVED' | 'DEPOSIT_RETURNED' | 'DEDUCTION';
      amount: number;
      note?: string;
    },
  ) {
    return this.service.add(user.sub, agreementId, body);
  }
  @Patch(':id/confirm') confirm(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.service.respond(user.sub, id, 'CONFIRMED');
  }
  @Patch(':id/dispute') dispute(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.service.respond(user.sub, id, 'DISPUTED');
  }
}
