import { BadRequestException } from '@nestjs/common';
import type { AnalyticsGroup } from './dto/admin-analytics-query.dto';

export interface AnalyticsRange {
  from: Date;
  toExclusive: Date;
  previousFrom: Date;
  previousToExclusive: Date;
  groupBy: AnalyticsGroup;
  days: number;
}

const DAY_MS = 86_400_000;

export function resolveAnalyticsRange(
  fromValue: string | undefined,
  toValue: string | undefined,
  requestedGroup?: AnalyticsGroup,
  now = new Date(),
): AnalyticsRange {
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const from = fromValue
    ? parseUtcDate(fromValue)
    : new Date(today.getTime() - 29 * DAY_MS);
  const to = toValue ? parseUtcDate(toValue) : today;
  if (from > to) throw new BadRequestException('from must be on or before to');

  const fiveYearsAfterFrom = new Date(from);
  fiveYearsAfterFrom.setUTCFullYear(fiveYearsAfterFrom.getUTCFullYear() + 5);
  if (to > fiveYearsAfterFrom) {
    throw new BadRequestException(
      'Analytics date range cannot exceed five years',
    );
  }
  const toExclusive = new Date(to.getTime() + DAY_MS);

  const days = Math.round((toExclusive.getTime() - from.getTime()) / DAY_MS);
  const twoYearsAfterFrom = new Date(from);
  twoYearsAfterFrom.setUTCFullYear(twoYearsAfterFrom.getUTCFullYear() + 2);
  const overTwoYears = to > twoYearsAfterFrom;
  const groupBy = requestedGroup ?? (overTwoYears ? 'year' : 'day');
  if (overTwoYears && groupBy !== 'year') {
    throw new BadRequestException(
      'Use year grouping for ranges longer than two years',
    );
  }
  const previousFrom = new Date(from.getTime() - days * DAY_MS);
  return {
    from,
    toExclusive,
    previousFrom,
    previousToExclusive: from,
    groupBy,
    days,
  };
}

function parseUtcDate(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException('Dates must be valid YYYY-MM-DD values');
  }
  return date;
}

export function fillAnalyticsBuckets<T>(
  from: Date,
  toExclusive: Date,
  groupBy: AnalyticsGroup,
  rows: T[],
  valueKey: keyof T,
  dateKey: keyof T = 'bucket' as keyof T,
) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = bucketKey(new Date(String(row[dateKey])), groupBy);
    counts.set(key, Number(row[valueKey]) || 0);
  }
  const cursor = floorBucket(from, groupBy);
  const last = floorBucket(new Date(toExclusive.getTime() - 1), groupBy);
  const buckets: Array<{ bucket: string; count: number }> = [];
  while (cursor <= last) {
    const key = cursor.toISOString();
    buckets.push({ bucket: key, count: counts.get(key) ?? 0 });
    advanceBucket(cursor, groupBy);
  }
  return buckets;
}

export function bucketKey(date: Date, groupBy: AnalyticsGroup): string {
  return floorBucket(date, groupBy).toISOString();
}

function floorBucket(date: Date, groupBy: AnalyticsGroup): Date {
  const result = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  if (groupBy === 'year') result.setUTCMonth(0, 1);
  if (groupBy === 'month') result.setUTCDate(1);
  if (groupBy === 'week') {
    const mondayOffset = (result.getUTCDay() + 6) % 7;
    result.setUTCDate(result.getUTCDate() - mondayOffset);
  }
  return result;
}

function advanceBucket(date: Date, groupBy: AnalyticsGroup) {
  if (groupBy === 'day') date.setUTCDate(date.getUTCDate() + 1);
  else if (groupBy === 'week') date.setUTCDate(date.getUTCDate() + 7);
  else if (groupBy === 'month') date.setUTCMonth(date.getUTCMonth() + 1);
  else date.setUTCFullYear(date.getUTCFullYear() + 1);
}
