import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DepositLedgerStatus, DepositLedgerType } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class DepositLedgerService {
  constructor(private readonly prisma: PrismaService) {}
  private async agreementFor(userId: string, agreementId: string) {
    const agreement = await this.prisma.agreement.findUnique({
      where: { id: agreementId },
      select: { id: true, tenantId: true, landlordId: true },
    });
    if (!agreement) throw new NotFoundException('Agreement not found');
    if (agreement.tenantId !== userId && agreement.landlordId !== userId)
      throw new ForbiddenException(
        'Only the agreement parties can access this ledger',
      );
    return agreement;
  }
  async list(userId: string, agreementId: string) {
    await this.agreementFor(userId, agreementId);
    return this.prisma.depositLedgerEntry.findMany({
      where: { agreementId },
      include: {
        actor: { select: { id: true, fullName: true } },
        confirmedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }
  async add(
    userId: string,
    agreementId: string,
    body: {
      type: 'DEPOSIT_RECEIVED' | 'DEPOSIT_RETURNED' | 'DEDUCTION';
      amount: number;
      note?: string;
    },
  ) {
    await this.agreementFor(userId, agreementId);
    if (
      !Object.values(DepositLedgerType).includes(
        body.type as DepositLedgerType,
      ) ||
      !Number.isSafeInteger(body.amount) ||
      body.amount <= 0
    )
      throw new BadRequestException(
        'Enter a valid positive whole PKR amount and ledger type',
      );
    return this.prisma.depositLedgerEntry.create({
      data: {
        agreementId,
        actorId: userId,
        type: body.type,
        amount: body.amount,
        note: body.note?.trim().slice(0, 500) || null,
        currency: 'PKR',
      },
      include: { actor: { select: { id: true, fullName: true } } },
    });
  }
  async respond(userId: string, id: string, status: 'CONFIRMED' | 'DISPUTED') {
    const entry = await this.prisma.depositLedgerEntry.findUnique({
      where: { id },
    });
    if (!entry) throw new NotFoundException('Ledger entry not found');
    const agreement = await this.agreementFor(userId, entry.agreementId);
    if (
      entry.actorId === userId ||
      (agreement.tenantId !== userId && agreement.landlordId !== userId)
    )
      throw new ForbiddenException(
        'The other agreement party must acknowledge this entry',
      );
    if (entry.status !== DepositLedgerStatus.PENDING_CONFIRMATION)
      throw new BadRequestException('This entry has already been acknowledged');
    return this.prisma.depositLedgerEntry.update({
      where: { id },
      data: {
        status,
        confirmedById: userId,
        confirmedAt: status === 'CONFIRMED' ? new Date() : null,
      },
    });
  }
}
