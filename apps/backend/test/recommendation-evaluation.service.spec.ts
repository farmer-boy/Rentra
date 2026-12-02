import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RecommendationFeedbackType } from '@prisma/client';
import { RecommendationEvaluationQueryDto } from '../src/modules/recommendations/dto/recommendation-evaluation-query.dto';
import {
  calculateRecommendationMetrics,
  RecommendationEvaluationService,
} from '../src/modules/recommendations/recommendation-evaluation.service';

const now = new Date();

void test('calculates confirmed Precision@K, Recall@K, CTR and feedback rates from observed events', () => {
  const exposures = [
    {
      batchId: 'batch-a',
      userId: 'u1',
      listingId: 'l1',
      position: 1,
      matchScore: 80,
      createdAt: now,
      clickedAt: now,
    },
    {
      batchId: 'batch-a',
      userId: 'u1',
      listingId: 'l2',
      position: 2,
      matchScore: 40,
      createdAt: now,
      clickedAt: null,
    },
    {
      batchId: 'batch-a',
      userId: 'u1',
      listingId: 'l3',
      position: 3,
      matchScore: 60,
      createdAt: now,
      clickedAt: null,
    },
  ];
  const feedback = [
    {
      userId: 'u1',
      listingId: 'l1',
      type: RecommendationFeedbackType.INTERESTED,
      updatedAt: now,
    },
    {
      userId: 'u1',
      listingId: 'l2',
      type: RecommendationFeedbackType.NOT_INTERESTED,
      updatedAt: now,
    },
  ];
  const favorites = [{ userId: 'u1', listingId: 'l3', createdAt: now }];

  const result = calculateRecommendationMetrics(
    exposures,
    feedback,
    favorites,
    2,
  );
  assert.equal(result.totals.recommendationsGenerated, 3);
  assert.equal(result.totals.propertiesViewedFromRecommendations, 1);
  assert.equal(result.metrics.precisionAtK, 0.5);
  assert.equal(result.metrics.recallAtK, 0.5);
  assert.equal(result.metrics.clickThroughRate, 0.3333);
  assert.equal(result.metrics.interestedRate, 0.3333);
  assert.equal(result.metrics.favoriteConversionRate, 0.3333);
  assert.equal(result.metrics.notInterestedRate, 0.3333);
  assert.equal(result.metrics.averageMatchScore, 60);
  assert.equal(result.metrics.labelCoverageAtK, 1);
});

void test('does not invent metrics when there is no measured database data', async () => {
  const prisma = {
    recommendationExposure: { findMany: async () => [] },
    recommendationFeedback: { findMany: async () => [] },
    favorite: { findMany: async () => [] },
  };
  const service = new RecommendationEvaluationService(prisma as never);
  const query = Object.assign(new RecommendationEvaluationQueryDto(), {
    days: 30,
    k: 5,
  });
  const result = await service.getPlatformMetrics(query);
  assert.equal(result.dataStatus, 'INSUFFICIENT_DATA');
  assert.equal(result.dataSource, 'LIVE_DATABASE');
  assert.equal(result.isSimulated, false);
  assert.equal(result.metrics.precisionAtK, null);
  assert.equal(result.metrics.recallAtK, null);
  assert.equal(result.metrics.averageMatchScore, null);
});
