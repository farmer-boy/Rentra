import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { trimStringInput } from '../../../common/transforms';

export class TerminateAgreementDto {
  @ApiProperty({
    maxLength: 1000,
    description:
      'Required reason recorded with the terminated agreement and shown to both participants.',
  })
  @Transform(({ value }) => trimStringInput(value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}
