import { Module } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { DepositLedgerController } from './deposit-ledger.controller';
import { DepositLedgerService } from './deposit-ledger.service';
@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [DepositLedgerController],
  providers: [DepositLedgerService],
})
export class DepositLedgerModule {}
