import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PropertyType } from '@prisma/client';

export class EstimateRentDto {
  @ApiProperty({ example: 'Lahore' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  city!: string;

  @ApiProperty({ example: 'DHA' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  area!: string;

  @ApiProperty({ minimum: 0, maximum: 30 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(30)
  bedrooms!: number;

  @ApiProperty({ minimum: 0, maximum: 30 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(30)
  bathrooms!: number;

  @ApiProperty({ minimum: 0.1, maximum: 1000 })
  @Type(() => Number)
  @Min(0.1)
  @Max(1000)
  sizeMarla!: number;

  @ApiProperty()
  @IsBoolean()
  furnished!: boolean;

  @ApiPropertyOptional({ enum: PropertyType })
  @IsOptional()
  @IsEnum(PropertyType)
  propertyType?: PropertyType;

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  listedRent?: number;
}
