import assert from 'node:assert/strict';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { test } from 'node:test';
import { RecommendationsController } from '../src/modules/recommendations/recommendations.controller';
import { RecommendationsService } from '../src/modules/recommendations/recommendations.service';
import { JwtAuthGuard } from '../src/modules/auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../src/modules/properties/guards/optional-jwt-auth.guard';

void test('recommendation APIs are user scoped and remain guest-readable', async () => {
  const preferenceUsers: string[] = [];
  const recommendationUsers: (string | undefined)[] = [];
  const interactionUsers: string[] = [];
  const interactionWrites: Array<{
    userId: string;
    listingId: string;
    type: string;
  }> = [];
  const recommendationsService = {
    getPreferences: async (userId: string) => {
      preferenceUsers.push(userId);
      return { searchCount: 1, preferredCity: { value: 'Lahore' } };
    },
    findAll: async (_query: unknown, userId?: string) => {
      recommendationUsers.push(userId);
      return { items: [], pagination: { page: 1, limit: 10, total: 0 } };
    },
    getInteractionHistory: async (userId: string, limit: number) => {
      interactionUsers.push(userId);
      return [{ listingId: 'listing-a', type: 'VIEWED', limit }];
    },
    recordInteraction: async (
      userId: string,
      listingId: string,
      type: string,
    ) => {
      interactionWrites.push({ userId, listingId, type });
      return { userId, listingId, type };
    },
  };
  const jwtGuard = {
    canActivate(context: { switchToHttp: () => { getRequest: () => any } }) {
      const req = context.switchToHttp().getRequest();
      const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
      if (!token) return false;
      req.user = { sub: token };
      return true;
    },
  };
  const optionalGuard = {
    canActivate(context: { switchToHttp: () => { getRequest: () => any } }) {
      const req = context.switchToHttp().getRequest();
      const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
      if (token) req.user = { sub: token };
      return true;
    },
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [RecommendationsController],
    providers: [
      { provide: RecommendationsService, useValue: recommendationsService },
    ],
  })
    .overrideGuard(JwtAuthGuard)
    .useValue(jwtGuard)
    .overrideGuard(OptionalJwtAuthGuard)
    .useValue(optionalGuard)
    .compile();
  const app: INestApplication = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.init();
  try {
    await app.listen(0, '127.0.0.1');
    const baseUrl = await app.getUrl();

    const unauthenticated = await fetch(
      `${baseUrl}/recommendations/preferences`,
    );
    assert.equal(unauthenticated.status, 403);
    const unauthenticatedInteractions = await fetch(
      `${baseUrl}/recommendations/interactions`,
    );
    assert.equal(unauthenticatedInteractions.status, 403);

    const profileResponse = await fetch(
      `${baseUrl}/recommendations/preferences`,
      {
        headers: { Authorization: 'Bearer tenant-a' },
      },
    );
    assert.equal(profileResponse.status, 200);
    const profile = await profileResponse.json();
    assert.equal(profile.preferredCity.value, 'Lahore');
    assert.deepEqual(preferenceUsers, ['tenant-a']);

    const authenticatedRecommendations = await fetch(
      `${baseUrl}/recommendations`,
      {
        headers: { Authorization: 'Bearer tenant-b' },
      },
    );
    assert.equal(authenticatedRecommendations.status, 200);
    const guestRecommendations = await fetch(`${baseUrl}/recommendations`);
    assert.equal(guestRecommendations.status, 200);
    assert.deepEqual(recommendationUsers, ['tenant-b', undefined]);

    const historyResponse = await fetch(
      `${baseUrl}/recommendations/interactions?limit=12`,
      {
        headers: { Authorization: 'Bearer tenant-a' },
      },
    );
    assert.equal(historyResponse.status, 200);
    assert.deepEqual(await historyResponse.json(), [
      { listingId: 'listing-a', type: 'VIEWED', limit: 12 },
    ]);
    const interactionResponse = await fetch(
      `${baseUrl}/recommendations/listing-a/interactions`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer tenant-b',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type: 'NOT_INTERESTED' }),
      },
    );
    assert.equal(interactionResponse.status, 201);
    assert.deepEqual(interactionWrites, [
      { userId: 'tenant-b', listingId: 'listing-a', type: 'NOT_INTERESTED' },
    ]);
    assert.deepEqual(interactionUsers, ['tenant-a']);
    const invalidInteraction = await fetch(
      `${baseUrl}/recommendations/listing-a/interactions`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer tenant-b',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type: 'SOMETHING_ELSE' }),
      },
    );
    assert.equal(invalidInteraction.status, 400);
  } finally {
    await app.close();
  }
});
