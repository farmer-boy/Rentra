import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { trimStringInput } from '../../../common/transforms';

export class CreateTerminationReviewDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @Transform(({ value }) => trimStringInput(value))
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  comment!: string;
}
