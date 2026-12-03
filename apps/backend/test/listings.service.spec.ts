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
  assert.equal(capturedWhere.OR[0].type, PropertyType.HOSTEL);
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
