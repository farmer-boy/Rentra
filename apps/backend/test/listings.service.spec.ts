import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PropertyType } from '@prisma/client';
import { ListingsService } from '../src/modules/listings/listings.service';

void test('public hostel browse keeps a listing visible while any bed remains free', async () => {
  let capturedWhere: Record<string, any> | undefined;
  const prisma = {
    listing: {
      findMany: async (args: { where: Record<string, any> }) => {
        capturedWhere = args.where;
        return [];
      },
      count: async () => 0,
    },
  };
  const service = new ListingsService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );

  await service.findAll({ page: 1, limit: 10 } as never);

  assert.ok(capturedWhere);
  assert.ok(capturedWhere.OR[0].type.in.includes(PropertyType.HOSTEL));
  assert.ok(capturedWhere.OR[0].type.in.includes(PropertyType.HOTEL));
  assert.equal(capturedWhere.OR[1].agreements.none.status, 'ACTIVE');
  assert.ok(
    capturedWhere.OR[1].agreements.none.OR[1].endDate.gt instanceof Date,
  );
  assert.ok(
    capturedWhere.AND.some((clause: Record<string, any>) =>
      clause.OR?.some(
        (entry: Record<string, any>) =>
          entry.hostelDetails?.is?.availableBeds?.gt === 0,
      ),
    ),
  );
});

void test('public listing responses recover photos linked through the property', async () => {
  const propertyOnlyImage = {
    id: 'photo-1',
    url: 'https://images.example.test/property.jpg',
    sortOrder: 0,
    isPrimary: true,
  };
  let currentType: PropertyType = PropertyType.HOSTEL;
  const prisma = {
    listing: {
      findMany: async () => [
        {
          id: 'listing-1',
          type: currentType,
          images: [],
          property: {
            verificationStatus: 'PENDING',
            verificationSubmissions: [],
            images: [propertyOnlyImage],
          },
        },
      ],
      count: async () => 1,
    },
  };
  const service = new ListingsService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );

  for (const type of [
    PropertyType.HOSTEL,
    PropertyType.HOTEL,
    PropertyType.GUEST_HOUSE,
    PropertyType.HOUSE,
    PropertyType.FLAT,
    PropertyType.APARTMENT,
  ]) {
    currentType = type;
    const response = await service.findAll({
      page: 1,
      limit: 10,
      propertyType: type,
    } as never);
    assert.equal(response.items[0].type, type);
    assert.deepEqual(response.items[0].images, [propertyOnlyImage]);
  }
});
