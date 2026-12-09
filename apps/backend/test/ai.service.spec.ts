import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PropertyType } from '@prisma/client';
import { AiRentGuidanceDto } from '../src/modules/recommendations/ai.dto';
import { AiService } from '../src/modules/recommendations/ai.service';

function createService(rows: Array<Record<string, unknown>>) {
  let receivedQuery: Record<string, any> | undefined;
  const service = new AiService(
    {
      listing: {
        findMany: async (query: Record<string, any>) => {
          receivedQuery = query;
          return rows;
        },
      },
    } as never,
    {} as never,
  );
  return { service, getQuery: () => receivedQuery };
}

function request(propertyType: PropertyType) {
  return Object.assign(new AiRentGuidanceDto(), {
    consent: true,
    city: 'Lahore',
    area: 'Bahria Town',
    propertyType,
  });
}

test('flat rent guidance uses flats and apartments only, never hostels', async () => {
  const { service, getQuery } = createService([
    { rent: 20000, area: 'Bahria Town', type: PropertyType.FLAT, bedrooms: 2 },
    {
      rent: 30000,
      area: 'Bahria Town',
      type: PropertyType.APARTMENT,
      bedrooms: 2,
    },
    { rent: 40000, area: 'Bahria Town', type: PropertyType.FLAT, bedrooms: 3 },
    { rent: 5000, area: 'Bahria Town', type: PropertyType.HOSTEL, bedrooms: 1 },
  ]);

  const result = await service.rentGuidance(request(PropertyType.FLAT));

  assert.equal(result.sampleSize, 3);
  assert.deepEqual(
    result.rentRange && [
      result.rentRange.min,
      result.rentRange.median,
      result.rentRange.max,
    ],
    [20000, 30000, 40000],
  );
  assert.deepEqual(getQuery()?.where.type, {
    in: [PropertyType.APARTMENT, PropertyType.FLAT],
  });
  assert.doesNotMatch(result.summary, /hostel|mixed property/i);
});

test('flat rent guidance reports insufficient flat data instead of substituting other types', async () => {
  const { service } = createService([
    { rent: 5000, area: 'Bahria Town', type: PropertyType.HOSTEL, bedrooms: 1 },
    { rent: 8000, area: 'Bahria Town', type: PropertyType.HOSTEL, bedrooms: 2 },
    {
      rent: 10000,
      area: 'Bahria Town',
      type: PropertyType.HOSTEL,
      bedrooms: 3,
    },
  ]);

  const result = await service.rentGuidance(request(PropertyType.FLAT));

  assert.equal(result.sampleSize, 0);
  assert.equal(result.rentRange, null);
  assert.match(result.summary, /No available published flat listings/);
  assert.match(result.summary, /Other property types are excluded/);
});
