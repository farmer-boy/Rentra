import assert from 'node:assert/strict';
import test from 'node:test';
import { BadRequestException } from '@nestjs/common';
import {
  fillAnalyticsBuckets,
  resolveAnalyticsRange,
} from '../src/modules/admin/admin-analytics.utils';

test('resolves date-only analytics filters as inclusive UTC dates and creates an equal previous period', () => {
  const range = resolveAnalyticsRange('2026-01-01', '2026-01-03', 'day');
  assert.equal(range.from.toISOString(), '2026-01-01T00:00:00.000Z');
  assert.equal(range.toExclusive.toISOString(), '2026-01-04T00:00:00.000Z');
  assert.equal(range.previousFrom.toISOString(), '2025-12-29T00:00:00.000Z');
  assert.equal(
    range.previousToExclusive.toISOString(),
    '2026-01-01T00:00:00.000Z',
  );
});

test('rejects reversed, invalid and over-five-year analytics ranges', () => {
  assert.throws(
    () => resolveAnalyticsRange('2026-02-02', '2026-02-01', 'day'),
    BadRequestException,
  );
  assert.throws(
    () => resolveAnalyticsRange('2026-02-30', '2026-03-01', 'day'),
    BadRequestException,
  );
  assert.throws(
    () => resolveAnalyticsRange('2020-01-01', '2025-01-02', 'year'),
    BadRequestException,
  );
});

test('requires year grouping for ranges longer than two years', () => {
  assert.throws(
    () => resolveAnalyticsRange('2023-01-01', '2026-01-01', 'month'),
    BadRequestException,
  );
  assert.equal(
    resolveAnalyticsRange('2023-01-01', '2026-01-01').groupBy,
    'year',
  );
});

test('fills missing UTC day buckets with zero and keeps the end date inclusive', () => {
  const rows = [
    { bucket: new Date('2026-01-01T00:00:00.000Z'), count: 3 },
    { bucket: new Date('2026-01-03T00:00:00.000Z'), count: 1 },
  ];
  assert.deepEqual(
    fillAnalyticsBuckets(
      new Date('2026-01-01T00:00:00.000Z'),
      new Date('2026-01-04T00:00:00.000Z'),
      'day',
      rows,
      'count',
    ),
    [
      { bucket: '2026-01-01T00:00:00.000Z', count: 3 },
      { bucket: '2026-01-02T00:00:00.000Z', count: 0 },
      { bucket: '2026-01-03T00:00:00.000Z', count: 1 },
    ],
  );
});

test('fills continuous Monday-aligned weekly buckets', () => {
  const result = fillAnalyticsBuckets(
    new Date('2026-01-07T00:00:00.000Z'),
    new Date('2026-01-22T00:00:00.000Z'),
    'week',
    [{ bucket: new Date('2026-01-12T00:00:00.000Z'), count: 2 }],
    'count',
  );
  assert.deepEqual(
    result.map(({ bucket, count }) => [bucket, count]),
    [
      ['2026-01-05T00:00:00.000Z', 0],
      ['2026-01-12T00:00:00.000Z', 2],
      ['2026-01-19T00:00:00.000Z', 0],
    ],
  );
});
