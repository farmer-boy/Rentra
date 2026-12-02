import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';

export enum RecommendationInteractionType {
  VIEWED = 'VIEWED',
  FAVORITED = 'FAVORITED',
  INTERESTED = 'INTERESTED',
  NOT_INTERESTED = 'NOT_INTERESTED',
}

export class RecommendationInteractionDto {
  @ApiProperty({ enum: RecommendationInteractionType })
  @IsEnum(RecommendationInteractionType)
  type!: RecommendationInteractionType;
}
