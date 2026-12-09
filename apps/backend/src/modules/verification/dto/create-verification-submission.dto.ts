import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

export class CreateVerificationSubmissionDto {
  @ApiProperty({ enum: ['IDENTITY', 'HOST'] })
  @IsIn(['IDENTITY', 'HOST'])
  kind: 'IDENTITY' | 'HOST';

  @ApiPropertyOptional({
    description: 'Property address for host verification',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  propertyAddress?: string;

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
    description:
      'Verification details visible only to authorized administrators',
    type: Object,
  })
  @IsOptional()
  @IsObject()
  details?: Record<string, unknown>;

  @ApiPropertyOptional({
    type: [String],
    description: 'HTTPS evidence links for administrator review',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUrl({ protocols: ['https'], require_protocol: true }, { each: true })
  @MaxLength(2048, { each: true })
  evidenceUrls?: string[];
}
