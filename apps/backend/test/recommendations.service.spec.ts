import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FurnishedStatus,
  ListingAvailability,
  ListingPublicationStatus,
  PropertyType,
} from '@prisma/client';
import { RecommendationQueryDto } from '../src/modules/recommendations/dto/recommendation-query.dto';
import { RecommendationInteractionType } from '../src/modules/recommendations/dto/recommendation-interaction.dto';
import { RecommendationsService } from '../src/modules/recommendations/recommendations.service';

const now = new Date();

function search(overrides: Record<string, unknown> = {}) {
  return {
    city: 'Lahore',
    area: 'DHA',
    propertyType: PropertyType.APARTMENT,
    minRent: 25000,
    maxRent: 35000,
    bedrooms: 2,
    furnishedStatus: FurnishedStatus.FURNISHED,
    createdAt: now,
    ...overrides,
  };
}

function listing(overrides: Record<string, unknown> = {}) {
  return {
    id: 'listing-1',
    title: 'DHA Apartment',
    city: 'Lahore',
    area: 'DHA',
    type: PropertyType.APARTMENT,
    rent: 30000,
    bedrooms: 2,
    furnishedStatus: FurnishedStatus.FURNISHED,
    createdAt: now,
    property: null,
    ...overrides,
  };
}

function createService(
  options: {
    searches?: ReturnType<typeof search>[];
    listings?: ReturnType<typeof listing>[];
    feedback?: Array<Record<string, unknown>>;
    favorites?: Array<Record<string, unknown>>;
    views?: Array<Record<string, unknown>>;
    feedbackReadFails?: boolean;
    mlClient?: {
      rank: (
        features: Array<Record<string, number>>,
      ) => Promise<Array<{ index: number; relevanceScore: number }> | null>;
    };
  } = {},
) {
  let recommendationWhere: Record<string, unknown> | undefined;
  const prisma = {
    listingSearchHistory: {
      findMany: async () => options.searches ?? [],
      count: async () => options.searches?.length ?? 0,
    },
    favorite: { findMany: async () => options.favorites ?? [] },
    propertyView: { findMany: async () => options.views ?? [] },
    booking: { findMany: async () => [] },
    savedSearch: { findMany: async () => [] },
    listing: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        (options.listings ?? [listing()]).find(
          (item) => item.id === where.id,
        ) ?? null,
      count: async ({ where }: { where: Record<string, unknown> }) => {
        recommendationWhere = where;
        return options.listings?.length ?? 0;
      },
      findMany: async ({ where }: { where: Record<string, unknown> }) => {
        recommendationWhere = where;
        return options.listings ?? [];
      },
    },
    recommendationFeedback: {
      findMany: async () => {
        if (options.feedbackReadFails)
          throw new Error('feedback table unavailable');
        return options.feedback ?? [];
      },
      findUnique: async () => null,
      upsert: async ({
        create,
        update,
      }: {
        create: Record<string, unknown>;
        update: Record<string, unknown>;
      }) => ({ ...create, ...update }),
    },
    recommendationExposure: {
      createMany: async () => ({ count: 1 }),
      findFirst: async () => null,
      update: async () => ({}),
    },
  };
  const favoritesService = {
    add: async (userId: string, listingId: string) => ({ userId, listingId }),
  };
  const listingsService = {
    recordView: async (
      listingId: string,
      _sessionId?: string,
      userId?: string,
    ) => ({ listingId, userId }),
  };
  return {
    service: new RecommendationsService(
      prisma as never,
      favoritesService as never,
      listingsService as never,
      options.mlClient as never,
    ),
    getWhere: () => recommendationWhere,
  };
}

void test('preference profile uses search frequency and recency without inventing empty fields', async () => {
  const { service } = createService({
    searches: [
      search(),
      search({ createdAt: new Date(now.getTime() - 2 * 86_400_000) }),
      search({ city: 'Karachi', area: 'Clifton', maxRent: null }),
    ],
  });

  const profile = await service.getPreferences('tenant-1');

  assert.equal(profile.searchCount, 3);
  assert.equal(profile.status, 'GENERATED');
  assert.equal(profile.preferredCity?.value, 'Lahore');
  assert.equal(profile.preferredCity?.searches, 2);
  assert.equal(profile.preferredArea?.value, 'DHA');
  assert.equal(profile.preferredPropertyType?.value, PropertyType.APARTMENT);
  assert.equal(profile.preferredBedrooms?.value, 2);
  assert.equal(
    profile.preferredFurnishedStatus?.value,
    FurnishedStatus.FURNISHED,
  );
  assert.equal(profile.rentBudget?.minRent, 25000);
  assert.equal(profile.rentBudget?.maxRent, 35000);
});

void test('recent searches can outweigh a more frequent older location', async () => {
  const oldDate = new Date(now.getTime() - 60 * 86_400_000);
  const { service } = createService({
    searches: [
      search({ city: 'Karachi', createdAt: oldDate }),
      search({ city: 'Karachi', createdAt: oldDate }),
      search({ city: 'Karachi', createdAt: oldDate }),
      search({ city: 'Lahore', createdAt: now }),
      search({ city: 'Lahore', createdAt: new Date(now.getTime() - 1_000) }),
    ],
  });

  const profile = await service.getPreferences('tenant-1');
  assert.equal(profile.preferredCity?.value, 'Lahore');
  assert.equal(profile.preferredCity?.searches, 2);
});

void test('recommendations rank available listings using recent-search preferences and exclude own listings', async () => {
  const matching = listing();
  const other = listing({
    id: 'listing-2',
    title: 'Karachi House',
    city: 'Karachi',
    area: 'Clifton',
    type: PropertyType.HOUSE,
    rent: 80000,
    bedrooms: 4,
    furnishedStatus: FurnishedStatus.UNFURNISHED,
  });
  const { service, getWhere } = createService({
    searches: [
      search(),
      search({ createdAt: new Date(now.getTime() - 86_400_000) }),
    ],
    listings: [other, matching],
  });

  const result = await service.findAll(
    Object.assign(new RecommendationQueryDto(), { page: 1, limit: 10 }),
    'tenant-1',
  );

  assert.equal(result.personalized, true);
  assert.equal(result.items[0].property.id, 'listing-1');
  assert.notEqual(result.items[0].score, null);
  assert.equal(result.items[1].score, null);
  assert.ok((result.items[0].score ?? -1) > (result.items[1].score ?? -1));
  assert.ok(
    result.items[0].reasons.includes('Matches your preferred property type'),
  );
  assert.ok(result.items[0].reasons.includes('Within your usual rent budget'));
  const where = getWhere() as Record<string, unknown>;
  assert.equal(where.availability, ListingAvailability.AVAILABLE);
  assert.equal(where.publicationStatus, ListingPublicationStatus.PUBLISHED);
  assert.deepEqual(where.landlordId, { not: 'tenant-1' });
});

void test('new users receive non-personalized recent-listing fallback recommendations', async () => {
  const { service } = createService({ listings: [listing()] });

  const result = await service.findAll(
    Object.assign(new RecommendationQueryDto(), { page: 1, limit: 10 }),
    'new-tenant',
  );

  assert.equal(result.personalized, false);
  assert.equal(result.strategy, 'RULE_BASED');
  assert.equal(result.items[0].score, null);
  assert.deepEqual(result.items[0].reasons, [
    'Recent eligible listing; no preference match data yet',
  ]);
});

void test('recommendations keep working when one optional history source is unavailable', async () => {
  const { service } = createService({
    listings: [listing()],
    feedbackReadFails: true,
  });

  const result = await service.findAll(
    Object.assign(new RecommendationQueryDto(), { page: 1, limit: 10 }),
    'tenant-with-partial-history',
  );

  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].property.id, 'listing-1');
  assert.equal(result.personalized, false);
});

void test('uses ML ranking for users with preference or explicit query data', async () => {
  const first = listing({ id: 'listing-1', title: 'First' });
  const second = listing({
    id: 'listing-2',
    title: 'Second',
    city: 'Karachi',
    area: 'Clifton',
  });
  let receivedFeatureCount = 0;
  const { service } = createService({
    listings: [first, second],
    searches: [search()],
    mlClient: {
      rank: async (features) => {
        receivedFeatureCount = features.length;
        return [
          { index: 1, relevanceScore: 0.9 },
          { index: 0, relevanceScore: 0.1 },
        ];
      },
    },
  });
  const result = await service.findAll(
    Object.assign(new RecommendationQueryDto(), { page: 1, limit: 10 }),
    'tenant-1',
  );
  assert.equal(receivedFeatureCount, 2);
  assert.equal(result.strategy, 'ML_LOGISTIC_REGRESSION');
  assert.equal(result.items[0].property.id, 'listing-2');
  assert.equal(result.items[0].score, 90);
});

void test('guests receive safe fallback listings without user-specific history access', async () => {
  const { service } = createService({ listings: [listing()] });

  const result = await service.findAll(
    Object.assign(new RecommendationQueryDto(), { page: 1, limit: 10 }),
  );

  assert.equal(result.personalized, false);
  assert.equal(result.strategy, 'RULE_BASED');
  assert.equal(result.items[0].score, null);
  assert.equal(result.items.length, 1);
});

void test('explicitly rejected listings are omitted when alternatives exist and used only as fallback', async () => {
  const rejected = listing({ id: 'rejected' });
  const alternative = listing({
    id: 'alternative',
    city: 'Karachi',
    area: 'Clifton',
  });
  const feedback = [
    {
      listingId: 'rejected',
      type: 'NOT_INTERESTED',
      updatedAt: now,
      listing: {
        city: 'Lahore',
        area: 'DHA',
        type: PropertyType.APARTMENT,
        bedrooms: 2,
      },
    },
  ];
  const { service: withAlternative } = createService({
    listings: [rejected, alternative],
    feedback,
  });
  const query = Object.assign(new RecommendationQueryDto(), {
    page: 1,
    limit: 1,
  });
  const filtered = await withAlternative.findAll(query, 'tenant-1');
  assert.deepEqual(
    filtered.items.map((item) => item.property.id),
    ['alternative'],
  );

  const { service: withoutAlternative } = createService({
    listings: [rejected],
    feedback,
  });
  const fallback = await withoutAlternative.findAll(query, 'tenant-1');
  assert.equal(fallback.items[0].property.id, 'rejected');
  assert.ok(
    fallback.items[0].reasons.some((reason) =>
      reason.includes('not interested'),
    ),
  );
});

void test('interested feedback and repeated authenticated views personalize a listing', async () => {
  const { service } = createService({
    listings: [listing()],
    feedback: [
      {
        listingId: 'listing-1',
        type: 'INTERESTED',
        updatedAt: now,
        listing: {
          city: 'Lahore',
          area: 'DHA',
          type: PropertyType.APARTMENT,
          bedrooms: 2,
        },
      },
    ],
    views: [
      { listingId: 'listing-1', viewedAt: now },
      { listingId: 'listing-1', viewedAt: new Date(now.getTime() - 60_000) },
    ],
  });
  const result = await service.findAll(
    Object.assign(new RecommendationQueryDto(), { limit: 3 }),
    'tenant-1',
  );
  assert.equal(result.personalized, true);
  assert.ok(
    result.items[0].reasons.includes('You marked this property as interested'),
  );
  assert.equal(result.items[0].userInteraction?.feedback, 'INTERESTED');
  assert.equal(result.items[0].userInteraction?.viewedCount, 2);
});

void test('interaction writes are tied to the caller and duplicate feedback does not write again', async () => {
  let feedbackUpserts = 0;
  const delegated: string[] = [];
  const prisma = {
    listing: { findUnique: async () => ({ id: 'listing-1' }) },
    recommendationExposure: {
      findFirst: async () => null,
      update: async () => ({}),
    },
    recommendationFeedback: {
      findUnique: async () => ({ type: 'INTERESTED' }),
      upsert: async () => {
        feedbackUpserts += 1;
        return {};
      },
    },
  };
  const service = new RecommendationsService(
    prisma as never,
    {
      add: async (userId, listingId) => {
        delegated.push(`favorite:${userId}:${listingId}`);
        return {};
      },
    } as never,
    {
      recordView: async (listingId, _sessionId, userId) => {
        delegated.push(`view:${userId}:${listingId}`);
        return {};
      },
    } as never,
  );
  await service.recordInteraction(
    'tenant-a',
    'listing-1',
    RecommendationInteractionType.INTERESTED,
  );
  assert.equal(feedbackUpserts, 0);
  await service.recordInteraction(
    'tenant-b',
    'listing-1',
    RecommendationInteractionType.FAVORITED,
  );
  await service.recordInteraction(
    'tenant-c',
    'listing-1',
    RecommendationInteractionType.VIEWED,
  );
  assert.deepEqual(delegated, [
    'favorite:tenant-b:listing-1',
    'view:tenant-c:listing-1',
  ]);
});
