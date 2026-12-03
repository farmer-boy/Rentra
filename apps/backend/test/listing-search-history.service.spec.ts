import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ListingsService } from '../src/modules/listings/listings.service';
import { ListingQueryDto } from '../src/modules/listings/dto/listing-query.dto';

function createService() {
  const calls: { method: string; args: unknown }[] = [];
  const prisma = {
    listingSearchHistory: {
      create: async (args: unknown) => {
        calls.push({ method: 'create', args });
        return {};
      },
      findMany: async (args: unknown) => {
        calls.push({ method: 'findMany', args });
        return [];
      },
      deleteMany: async (args: unknown) => {
        calls.push({ method: 'deleteMany', args });
        return { count: 2 };
      },
    },
    listing: {
      findMany: async () => [],
      count: async () => 0,
    },
  };
  const service = new ListingsService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
    { notifyAdmins: async () => ({ notified: 0 }) } as never,
  );
  return { service, calls };
}

void test('records authenticated property search filters without affecting results', async () => {
  const { service, calls } = createService();
  const query = Object.assign(new ListingQueryDto(), {
    city: ' Lahore ',
    area: ' DHA ',
    minRent: 25000,
    maxRent: 50000,
    bedrooms: 2,
    hostel: ' family home ',
  });

  const result = await service.findAll(query, 'user-123');

  assert.equal(result.pagination.total, 0);
  assert.deepEqual(calls[0], {
    method: 'create',
    args: {
      data: {
        userId: 'user-123',
        query: 'family home',
        city: 'Lahore',
        country: null,
        province: null,
        area: 'DHA',
        blockSector: null,
        minRent: 25000,
        maxRent: 50000,
        propertyType: undefined,
        bedrooms: 2,
        furnishedStatus: undefined,
      },
    },
  });
});

void test('guest listing searches work without creating search history', async () => {
  const { service, calls } = createService();

  const result = await service.findAll(
    Object.assign(new ListingQueryDto(), { city: 'Lahore' }),
  );

  assert.equal(result.pagination.total, 0);
  assert.equal(
    calls.some((call) => call.method === 'create'),
    false,
  );
});

void test('search-history reads and clears are scoped to the authenticated user', async () => {
  const { service, calls } = createService();

  await service.getSearchHistory('user-456', 25);
  assert.deepEqual(calls[0], {
    method: 'findMany',
    args: {
      where: { userId: 'user-456' },
      orderBy: { createdAt: 'desc' },
      take: 25,
    },
  });

  assert.deepEqual(await service.clearSearchHistory('user-456'), {
    deletedCount: 2,
  });
  assert.deepEqual(calls[1], {
    method: 'deleteMany',
    args: { where: { userId: 'user-456' } },
  });
});

void test('search-history result limits are capped to the supported range', async () => {
  const { service, calls } = createService();

  await service.getSearchHistory('user-789', 1000);
  assert.deepEqual(calls[0], {
    method: 'findMany',
    args: {
      where: { userId: 'user-789' },
      orderBy: { createdAt: 'desc' },
      take: 100,
    },
  });
});
