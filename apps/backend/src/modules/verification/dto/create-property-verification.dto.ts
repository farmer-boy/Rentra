import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsObject, IsOptional } from 'class-validator';

export class CreatePropertyVerificationDto {
  @ApiPropertyOptional({
    description: 'Whether the applicant owns this property',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isOwner?: boolean;

  @ApiPropertyOptional({
    description: 'Property evidence details visible only to administrators',
    type: Object,
  })
  @IsOptional()
  @IsObject()
  details?: Record<string, unknown>;
}
