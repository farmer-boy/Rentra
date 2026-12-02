import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ServiceUnavailableException } from '@nestjs/common';
import {
  ListingAvailability,
  ListingPublicationStatus,
  RentalDuration,
} from '@prisma/client';
import { EstimateRentDto } from '../src/modules/rent-estimate/dto/estimate-rent.dto';
import { RentEstimateService } from '../src/modules/rent-estimate/rent-estimate.service';

const input: EstimateRentDto = {
  city: 'Lahore',
  area: 'DHA',
  bedrooms: 3,
  bathrooms: 2,
  sizeMarla: 5,
  furnished: true,
  listedRent: 100000,
};

function createService(rows: Array<Record<string, unknown>>) {
  let received: Record<string, unknown> | undefined;
  const prisma = {
    listing: {
      findMany: async (args: Record<string, unknown>) => {
        received = args;
        return rows;
      },
    },
  };
  return {
    service: new RentEstimateService(prisma as never),
    getQuery: () => received,
  };
}

const comparables = [
  {
    rent: 80000,
    area: 'DHA',
    bedrooms: 3,
    bathrooms: 2,
    sqft: 1361,
    furnishedStatus: 'FURNISHED',
  },
  {
    rent: 95000,
    area: 'DHA',
    bedrooms: 3,
    bathrooms: 2,
    sqft: 1361,
    furnishedStatus: 'FURNISHED',
  },
  {
    rent: 110000,
    area: 'DHA',
    bedrooms: 3,
    bathrooms: 2,
    sqft: 1361,
    furnishedStatus: 'FURNISHED',
  },
];

void test('estimates rent from current published comparable Rentra listings', async () => {
  const { service, getQuery } = createService(comparables);
  const result = await service.estimate(input);
  assert.equal(result.fair_rent, 95000);
  assert.equal(result.badge, 'Fair');
  assert.equal(result.sample_size, 3);
  assert.deepEqual(result.confidence_range, { lower: 80000, upper: 95000 });
  const query = getQuery()!;
  assert.deepEqual(query.where, {
    publicationStatus: ListingPublicationStatus.PUBLISHED,
    availability: ListingAvailability.AVAILABLE,
    rentalDuration: { in: [RentalDuration.MONTHLY, RentalDuration.LONG_TERM] },
    city: { contains: 'Lahore', mode: 'insensitive' },
  });
});

void test('requires at least three comparable listings and skips unready inline estimates', async () => {
  const { service } = createService(comparables.slice(0, 2));
  await assert.rejects(service.estimate(input), ServiceUnavailableException);
  assert.equal(
    await service.estimateForListing({ ...input, sizeMarla: 0.05 }),
    null,
  );
});

void test('skips listing estimates when details are outside model bounds', async () => {
  const { service } = createService(comparables);

  assert.equal(
    await service.estimateForListing({ ...input, sizeMarla: 0.05 }),
    null,
  );
});
