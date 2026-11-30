import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { trimStringInput } from '../../../common/transforms';

export class RespondTerminationOutcomeDto {
  @IsIn(['ACCEPT_REJECTION', 'CONTEST'])
  decision!: 'ACCEPT_REJECTION' | 'CONTEST';

  @IsOptional()
  @Transform(({ value }) => trimStringInput(value))
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
