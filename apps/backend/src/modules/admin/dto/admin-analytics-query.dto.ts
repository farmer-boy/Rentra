import { IsDateString, IsIn, IsOptional, Matches } from 'class-validator';

export const ANALYTICS_GROUPS = ['day', 'week', 'month', 'year'] as const;
export type AnalyticsGroup = (typeof ANALYTICS_GROUPS)[number];

export class AdminAnalyticsQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  to?: string;

  @IsOptional()
  @IsIn(ANALYTICS_GROUPS)
  groupBy?: AnalyticsGroup;
}
