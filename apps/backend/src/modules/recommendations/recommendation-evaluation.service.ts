import { Injectable } from '@nestjs/common';
import { RecommendationFeedbackType } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RecommendationEvaluationQueryDto } from './dto/recommendation-evaluation-query.dto';

type Exposure = {
  batchId: string;
  userId: string;
  listingId: string;
  position: number;
  matchScore: number | null;
  createdAt: Date;
  clickedAt: Date | null;
};

type Feedback = {
  userId: string;
  listingId: string;
  type: RecommendationFeedbackType;
  updatedAt: Date;
};

type Favorite = { userId: string; listingId: string; createdAt: Date };

export function calculateRecommendationMetrics(
  exposures: Exposure[],
  feedback: Feedback[],
  favorites: Favorite[],
  k: number,
) {
  const feedbackByUserListing = new Map(
    feedback.map((item) => [`${item.userId}:${item.listingId}`, item]),
  );
  const favoriteByUserListing = new Map(
    favorites.map((item) => [`${item.userId}:${item.listingId}`, item]),
  );

  let clicked = 0;
  let interested = 0;
  let favorited = 0;
  let notInterested = 0;
  let scoreTotal = 0;
  let scoredRecommendations = 0;
  let topKServed = 0;
  let topKJudged = 0;
  let topKRelevant = 0;
  let relevantInAllRanks = 0;
  let relevantInTopK = 0;

  for (const exposure of exposures) {
    const key = `${exposure.userId}:${exposure.listingId}`;
    const feedbackRecord = feedbackByUserListing.get(key);
    const favoriteRecord = favoriteByUserListing.get(key);
    const hasInterested = Boolean(
      feedbackRecord?.type === RecommendationFeedbackType.INTERESTED &&
      feedbackRecord.updatedAt >= exposure.createdAt,
    );
    const hasRejected = Boolean(
      feedbackRecord?.type === RecommendationFeedbackType.NOT_INTERESTED &&
      feedbackRecord.updatedAt >= exposure.createdAt,
    );
    const hasFavorite = Boolean(
      favoriteRecord && favoriteRecord.createdAt >= exposure.createdAt,
    );
    const latestPositive = Math.max(
      hasInterested ? feedbackRecord!.updatedAt.getTime() : 0,
      hasFavorite ? favoriteRecord!.createdAt.getTime() : 0,
    );
    const negativeAt = hasRejected ? feedbackRecord!.updatedAt.getTime() : 0;
    const relevant = latestPositive > 0 && latestPositive > negativeAt;
    const judged = relevant || negativeAt > 0;

    if (exposure.clickedAt) clicked += 1;
    if (hasInterested) interested += 1;
    if (hasFavorite) favorited += 1;
    if (hasRejected) notInterested += 1;
    if (exposure.matchScore !== null) {
      scoreTotal += exposure.matchScore;
      scoredRecommendations += 1;
    }
    if (relevant) relevantInAllRanks += 1;
    if (exposure.position <= k) {
      topKServed += 1;
      if (judged) topKJudged += 1;
      if (relevant) {
        topKRelevant += 1;
        relevantInTopK += 1;
      }
    }
  }

  const ratio = (numerator: number, denominator: number) =>
    denominator ? Number((numerator / denominator).toFixed(4)) : null;

  return {
    totals: {
      recommendationsGenerated: exposures.length,
      propertiesViewedFromRecommendations: clicked,
      interestedProperties: interested,
      favoritedProperties: favorited,
      rejectedRecommendations: notInterested,
      scoredRecommendations,
    },
    metrics: {
      precisionAtK: topKJudged ? ratio(topKRelevant, topKServed) : null,
      recallAtK: relevantInAllRanks
        ? ratio(relevantInTopK, relevantInAllRanks)
        : null,
      clickThroughRate: ratio(clicked, exposures.length),
      interestedRate: ratio(interested, exposures.length),
      favoriteConversionRate: ratio(favorited, exposures.length),
      notInterestedRate: ratio(notInterested, exposures.length),
      averageMatchScore: scoredRecommendations
        ? Number((scoreTotal / scoredRecommendations).toFixed(2))
        : null,
      labelCoverageAtK: ratio(topKJudged, topKServed),
    },
    evaluation: {
      relevanceLabels:
        'Interested or favorited after exposure = relevant; Not interested after exposure = not relevant.',
      precisionDefinition:
        'Confirmed relevant top-K exposures divided by served top-K exposures; unlabelled items are not counted as confirmed relevant.',
      recallDefinition:
        'Relevant top-K exposures divided by all relevant exposures served in the selected period.',
      matchScoreDefinition:
        'Mean explainable rule-based match score; it is not an ML accuracy metric.',
    },
  };
}

@Injectable()
export class RecommendationEvaluationService {
  constructor(private readonly prisma: PrismaService) {}

  async getPlatformMetrics(query: RecommendationEvaluationQueryDto) {
    const days = Math.min(Math.max(query.days ?? 30, 1), 365);
    const k = Math.min(Math.max(query.k ?? 5, 1), 20);
    const generatedAt = new Date();
    const from = new Date(generatedAt.getTime() - days * 86_400_000);
    const exposureWhere = { createdAt: { gte: from, lte: generatedAt } };

    const [exposures, feedback, favorites] = await Promise.all([
      this.prisma.recommendationExposure.findMany({
        where: exposureWhere,
        select: {
          batchId: true,
          userId: true,
          listingId: true,
          position: true,
          matchScore: true,
          createdAt: true,
          clickedAt: true,
        },
      }),
      this.prisma.recommendationFeedback.findMany({
        where: {
          updatedAt: { gte: from, lte: generatedAt },
          type: {
            in: [
              RecommendationFeedbackType.INTERESTED,
              RecommendationFeedbackType.NOT_INTERESTED,
            ],
          },
        },
        select: { userId: true, listingId: true, type: true, updatedAt: true },
      }),
      this.prisma.favorite.findMany({
        where: {
          listingId: { not: null },
          createdAt: { gte: from, lte: generatedAt },
        },
        select: { userId: true, listingId: true, createdAt: true },
      }),
    ]);

    const totals = calculateRecommendationMetrics(
      exposures as Exposure[],
      feedback as Feedback[],
      favorites.filter((favorite) => favorite.listingId !== null) as Favorite[],
      k,
    );
    return {
      ...totals,
      period: { from: from.toISOString(), to: generatedAt.toISOString(), days },
      k,
      dataStatus: exposures.length ? 'MEASURED' : 'INSUFFICIENT_DATA',
      dataSource: 'LIVE_DATABASE',
      isSimulated: false,
      accuracyClaimed: false,
      uniqueUsers: new Set(
        (exposures as Exposure[]).map((exposure) => exposure.userId),
      ).size,
    };
  }
}
