import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod } from '@prisma/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class RecordManualRentPaymentDto {
  @ApiProperty({
    example: '2026-12',
    description: 'Billing month in YYYY-MM format.',
  })
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  billingMonth!: string;

  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  method!: PaymentMethod;

  @ApiPropertyOptional({
    maxLength: 120,
    description:
      'Optional transfer reference; do not enter account or card secrets.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  transactionId?: string;
}
