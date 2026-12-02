import { Injectable } from '@nestjs/common';
import { RecommendationFeedbackType } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  RecommendationMlClient,
  RecommendationMlFeatures,
} from './recommendation-ml.client';

const MINIMUMS = {
  labelledExamples: 100,
  uniqueUsers: 10,
  positiveExamples: 25,
  negativeExamples: 25,
  recommendationBatches: 10,
};

@Injectable()
export class RecommendationMlService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly client: RecommendationMlClient,
  ) {}

  async getStatus() {
    const [counts, service] = await Promise.all([
      this.prisma.recommendationExposure.aggregate({
        _count: { _all: true },
        _min: { createdAt: true },
      }),
      this.client.status(),
    ]);
    const [users, batches] = await Promise.all([
      this.prisma.recommendationExposure.findMany({
        distinct: ['userId'],
        select: { userId: true },
      }),
      this.prisma.recommendationExposure.findMany({
        distinct: ['batchId'],
        select: { batchId: true },
      }),
    ]);
    return {
      ...service,
      dataStatus:
        counts._count._all === 0 ? 'INSUFFICIENT_DATA' : service.dataStatus,
      observedExposures: counts._count._all,
      uniqueUsers: users.length,
      recommendationBatches: batches.length,
      minimums: MINIMUMS,
      trainingEnabled: this.client.isConfigured(),
      accuracyClaimed: false,
      note: 'Views without explicit feedback are weak training signals only; unclicked listings are never treated as negatives.',
    };
  }

  async trainFromDatabase() {
    const exposureRows = await this.prisma.recommendationExposure.findMany({
      orderBy: [{ createdAt: 'desc' }, { batchId: 'desc' }],
      take: 50_000,
      select: {
        batchId: true,
        userId: true,
        listingId: true,
        matchScore: true,
        mlFeatures: true,
        createdAt: true,
        clickedAt: true,
      },
    });
    const exposures = exposureRows
      .filter((row) => row.mlFeatures !== null)
      .sort(
        (left, right) => left.createdAt.getTime() - right.createdAt.getTime(),
      );
    if (!exposures.length) {
      const current = await this.client.status();
      return {
        status: 'INSUFFICIENT_DATA',
        modelActive: Boolean(current.modelActive),
        counts: { labelledExamples: 0, uniqueUsers: 0 },
        minimums: MINIMUMS,
        accuracyClaimed: false,
      };
    }
    const since = exposures[0].createdAt;
    const [feedback, favorites] = await Promise.all([
      this.prisma.recommendationFeedback.findMany({
        where: { updatedAt: { gte: since } },
        select: { userId: true, listingId: true, type: true, updatedAt: true },
      }),
      this.prisma.favorite.findMany({
        where: { createdAt: { gte: since }, listingId: { not: null } },
        select: { userId: true, listingId: true, createdAt: true },
      }),
    ]);
    const feedbackByPair = new Map(
      feedback.map((row) => [`${row.userId}:${row.listingId}`, row]),
    );
    const favoriteByPair = new Map(
      favorites
        .filter((row) => row.listingId)
        .map((row) => [`${row.userId}:${row.listingId}`, row]),
    );
    const examples: Record<string, unknown>[] = [];
    const labelledUserIds = new Set<string>();
    for (const exposure of exposures) {
      const pair = `${exposure.userId}:${exposure.listingId}`;
      const feedbackRow = feedbackByPair.get(pair);
      const favoriteRow = favoriteByPair.get(pair);
      const explicit =
        feedbackRow && feedbackRow.updatedAt >= exposure.createdAt
          ? feedbackRow
          : null;
      const favorited =
        favoriteRow && favoriteRow.createdAt >= exposure.createdAt
          ? favoriteRow
          : null;
      let label: 0 | 1 | null = null;
      let weight = 1;
      let relevance: 0 | 1 | null = null;
      const explicitPositiveAt = Math.max(
        explicit?.type === RecommendationFeedbackType.INTERESTED
          ? explicit.updatedAt.getTime()
          : 0,
        favorited?.createdAt.getTime() ?? 0,
      );
      const explicitNegativeAt =
        explicit?.type === RecommendationFeedbackType.NOT_INTERESTED
          ? explicit.updatedAt.getTime()
          : 0;
      if (explicitPositiveAt > 0 || explicitNegativeAt > 0) {
        if (explicitPositiveAt > explicitNegativeAt) {
          label = 1;
          relevance = 1;
        } else {
          label = 0;
          relevance = 0;
        }
      } else if (
        exposure.clickedAt &&
        exposure.clickedAt >= exposure.createdAt
      ) {
        label = 1;
        weight = 0.25;
      }
      if (label === null) continue;
      const features = exposure.mlFeatures as Record<string, unknown>;
      if (
        !features ||
        typeof features !== 'object' ||
        Object.keys(features).some(
          (key) =>
            typeof features[key] !== 'number' ||
            !Number.isFinite(features[key]),
        )
      )
        continue;
      examples.push({
        batch_id: exposure.batchId,
        occurred_at: exposure.createdAt.toISOString(),
        features: features as RecommendationMlFeatures,
        label,
        sample_weight: weight,
        relevance,
        baseline_score: exposure.matchScore,
      });
      labelledUserIds.add(exposure.userId);
    }
    const uniqueUsers = labelledUserIds.size;
    const positives = examples.filter((row) => row.label === 1).length;
    const negatives = examples.length - positives;
    const batches = new Set(examples.map((row) => row.batch_id)).size;
    const counts = {
      labelledExamples: examples.length,
      positiveExamples: positives,
      negativeExamples: negatives,
      uniqueUsers,
      recommendationBatches: batches,
    };
    const enough =
      counts.labelledExamples >= MINIMUMS.labelledExamples &&
      uniqueUsers >= MINIMUMS.uniqueUsers &&
      positives >= MINIMUMS.positiveExamples &&
      negatives >= MINIMUMS.negativeExamples &&
      batches >= MINIMUMS.recommendationBatches;
    if (!enough) {
      const current = await this.client.status();
      return {
        status: 'INSUFFICIENT_DATA',
        modelActive: Boolean(current.modelActive),
        counts,
        minimums: MINIMUMS,
        missing: Object.keys(MINIMUMS).filter(
          (key) => counts[key] < MINIMUMS[key],
        ),
        accuracyClaimed: false,
      };
    }
    return this.client.train(examples, uniqueUsers);
  }
}
