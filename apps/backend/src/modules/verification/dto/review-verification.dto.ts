import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class ReviewVerificationDto {
  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  @IsIn(['APPROVED', 'REJECTED'])
  decision: 'APPROVED' | 'REJECTED';

  @ApiProperty({
    required: false,
    description: 'Required when decision is REJECTED',
  })
  @ValidateIf((dto: ReviewVerificationDto) => dto.decision === 'REJECTED')
  @IsString()
  @Matches(/\S/)
  @MaxLength(1000)
  reviewNotes?: string;
}
