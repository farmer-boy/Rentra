import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { trimStringInput } from '../../../common/transforms';

export class RespondAgreementAmendmentDto {
  @IsIn(['ACCEPT', 'REJECT'])
  decision!: 'ACCEPT' | 'REJECT';

  @IsOptional()
  @Transform(({ value }) => trimStringInput(value))
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
