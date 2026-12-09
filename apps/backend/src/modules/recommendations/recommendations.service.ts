import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  AgreementStatus,
  BookingStatus,
  FurnishedStatus,
  ListingAvailability,
  ListingPublicationStatus,
  Prisma,
  RecommendationFeedbackType,
  PropertyType,
  VerificationStatus,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { FavoritesService } from '../favorites/favorites.service';
import { ListingsService } from '../listings/listings.service';
import { RecommendationQueryDto } from './dto/recommendation-query.dto';
import { RecommendationInteractionType } from './dto/recommendation-interaction.dto';
import {
  RecommendationMlClient,
  RecommendationMlFeatures,
} from './recommendation-ml.client';

const WEIGHTS = {
  city: 25,
  area: 20,
  propertyType: 15,
  budget: 15,
  bedrooms: 10,
  furnishing: 10,
  favorite: 7,
  view: 5,
  booking: 3,
  interested: 15,
  notInterestedPenalty: 35,
} as const;

type HistorySignals = {
  city: Map<string, number>;
  area: Map<string, number>;
  propertyType: Map<PropertyType, number>;
  bedrooms: Map<number, number>;
  furnishedStatus: Map<FurnishedStatus, number>;
  budgetMin: number | null;
  budgetMax: number | null;
  searchCount: number;
  favoriteListingIds: Set<string>;
  interestedListingIds: Set<string>;
  notInterestedListingIds: Set<string>;
  viewedListingCounts: Map<string, number>;
};

type SearchHistoryRow = {
  city: string | null;
  area: string | null;
  propertyType: PropertyType | null;
  minRent: number | null;
  maxRent: number | null;
  bedrooms: number | null;
  furnishedStatus: FurnishedStatus | null;
  createdAt: Date;
};

@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly favoritesService: FavoritesService,
    private readonly listingsService: ListingsService,
    private readonly recommendationMlClient?: RecommendationMlClient,
  ) {}

  async recordInteraction(
    userId: string,
    listingId: string,
    type: RecommendationInteractionType,
  ) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true },
    });
    if (!listing) throw new NotFoundException('Listing not found');

    if (type === RecommendationInteractionType.VIEWED) {
      try {
        const exposure = await this.prisma.recommendationExposure.findFirst({
          where: { userId, listingId, clickedAt: null },
          orderBy: { createdAt: 'desc' },
          select: { id: true },
        });
        if (exposure) {
          await this.prisma.recommendationExposure.update({
            where: { id: exposure.id },
            data: { clickedAt: new Date() },
          });
        }
      } catch {
        this.logger.warn('Could not record recommendation click attribution.');
      }
      return this.listingsService.recordView(listingId, undefined, userId);
    }
    if (type === RecommendationInteractionType.FAVORITED) {
      return this.favoritesService.add(userId, listingId);
    }

    const feedbackType =
      type === RecommendationInteractionType.INTERESTED
        ? RecommendationFeedbackType.INTERESTED
        : RecommendationFeedbackType.NOT_INTERESTED;
    const uniqueKey = { userId_listingId: { userId, listingId } };
    const existing = await this.prisma.recommendationFeedback.findUnique({
      where: uniqueKey,
    });
    if (existing?.type === feedbackType) return existing;

    return this.prisma.recommendationFeedback.upsert({
      where: uniqueKey,
      create: { userId, listingId, type: feedbackType },
      update: { type: feedbackType },
    });
  }

  async clearFeedback(userId: string, listingId: string) {
    const result = await this.prisma.recommendationFeedback.deleteMany({
      where: { userId, listingId },
    });
    return { cleared: result.count > 0 };
  }

  async getInteractionHistory(userId: string, limit = 50) {
    const take = Math.min(Math.max(limit, 1), 100);
    const [views, favorites, feedback] = await Promise.all([
      this.prisma.propertyView.findMany({
        where: { userId, listingId: { not: null } },
        orderBy: { viewedAt: 'desc' },
        take,
        select: {
          listingId: true,
          viewedAt: true,
          listing: { select: { title: true } },
        },
      }),
      this.prisma.favorite.findMany({
        where: { userId, listingId: { not: null } },
        orderBy: { createdAt: 'desc' },
        take,
        select: {
          listingId: true,
          createdAt: true,
          listing: { select: { title: true } },
        },
      }),
      this.prisma.recommendationFeedback.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        take,
        select: {
          listingId: true,
          type: true,
          createdAt: true,
          updatedAt: true,
          listing: { select: { title: true } },
        },
      }),
    ]);

    return [
      ...views.map((view) => ({
        listingId: view.listingId,
        title: view.listing?.title ?? null,
        type: RecommendationInteractionType.VIEWED,
        occurredAt: view.viewedAt,
      })),
      ...favorites.map((favorite) => ({
        listingId: favorite.listingId,
        title: favorite.listing?.title ?? null,
        type: RecommendationInteractionType.FAVORITED,
        occurredAt: favorite.createdAt,
      })),
      ...feedback.map((entry) => ({
        listingId: entry.listingId,
        title: entry.listing.title,
        type: entry.type,
        occurredAt: entry.updatedAt,
      })),
    ]
      .sort(
        (left, right) => right.occurredAt.getTime() - left.occurredAt.getTime(),
      )
      .slice(0, take);
  }

  async findAll(query: RecommendationQueryDto, userId?: string) {
    const sanitizedLimit = Math.min(Math.max(query.limit ?? 10, 1), 50);
    const sanitizedPage = Math.max(query.page ?? 1, 1);

    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new BadRequestException('minPrice cannot be greater than maxPrice');
    }

    const where: Prisma.ListingWhereInput = {
      publicationStatus: ListingPublicationStatus.PUBLISHED,
      availability: ListingAvailability.AVAILABLE,
      AND: [
        {
          OR: [
            { type: { not: PropertyType.HOSTEL } },
            { hostelDetails: { is: { availableBeds: { gt: 0 } } } },
          ],
        },
      ],
      agreements: {
        none: {
          status: AgreementStatus.ACTIVE,
          OR: [{ endDate: null }, { endDate: { gt: new Date() } }],
        },
      },
      ...(query.city && {
        city: { contains: query.city.trim(), mode: 'insensitive' },
      }),
      ...(query.area && {
        area: { contains: query.area.trim(), mode: 'insensitive' },
      }),
      ...(query.propertyType && { type: query.propertyType }),
      ...(query.bedrooms !== undefined && { bedrooms: query.bedrooms }),
      ...((query.minPrice !== undefined || query.maxPrice !== undefined) && {
        rent: {
          gte: query.minPrice ?? 0,
          lte: query.maxPrice,
        },
      }),
      ...(userId && { landlordId: { not: userId } }),
    };

    const candidates = await this.prisma.listing.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { rent: 'asc' }],
      select: {
        id: true,
        title: true,
        city: true,
        area: true,
        type: true,
        rent: true,
        bedrooms: true,
        furnishedStatus: true,
        createdAt: true,
        property: { select: { verificationStatus: true } },
      },
    });

    const userSignals = userId
      ? await this.getUserHistorySignals(userId)
      : this.emptySignals();

    const scoredProperties = candidates
      .map((listing) => {
        const property = {
          ...listing,
          propertyType: listing.type,
          price: listing.rent,
          verificationStatus: listing.property?.verificationStatus ?? null,
        };
        const normalizedCity = this.normalize(property.city);
        const normalizedArea = this.normalize(property.area);
        const reasons: string[] = [];
        const seenReasons = new Set<string>();
        let score = 0;

        const addReason = (reason: string) => {
          if (!reason || seenReasons.has(reason)) {
            return;
          }
          seenReasons.add(reason);
          reasons.push(reason);
        };

        const addSignal = (signalWeight: number, reason: string) => {
          score += signalWeight;
          addReason(reason);
        };

        if (query.city && this.normalize(query.city) === normalizedCity) {
          addSignal(WEIGHTS.city, 'Matches your preferred city');
        }

        if (query.area && this.normalize(query.area) === normalizedArea) {
          addSignal(WEIGHTS.area, 'Matches your preferred area');
        }

        if (
          query.propertyType &&
          property.propertyType === query.propertyType
        ) {
          addSignal(
            WEIGHTS.propertyType,
            'Matches your selected property type',
          );
        }

        if (query.minPrice !== undefined || query.maxPrice !== undefined) {
          const withinBudget =
            property.price >= (query.minPrice ?? property.price) &&
            property.price <= (query.maxPrice ?? property.price);
          if (withinBudget) {
            addSignal(WEIGHTS.budget, 'Matches your selected budget');
          }
        }

        if (userSignals.budgetMin !== null || userSignals.budgetMax !== null) {
          const lower = userSignals.budgetMin ?? 0;
          const upper = userSignals.budgetMax ?? Number.MAX_SAFE_INTEGER;
          if (property.price >= lower && property.price <= upper) {
            addSignal(WEIGHTS.budget, 'Within your usual rent budget');
          }
        }

        if (
          query.bedrooms !== undefined &&
          property.bedrooms === query.bedrooms
        ) {
          addSignal(WEIGHTS.bedrooms, 'Matches your bedroom preference');
        }

        const cityWeight = userSignals.city.get(normalizedCity);
        if (cityWeight) {
          addSignal(
            Math.round(WEIGHTS.city * cityWeight),
            'Matches your preferred city from recent searches and activity',
          );
        }

        const areaWeight = userSignals.area.get(normalizedArea);
        if (areaWeight) {
          addSignal(
            Math.round(WEIGHTS.area * areaWeight),
            'Matches your preferred area from recent searches and activity',
          );
        }

        const propertyTypeWeight = userSignals.propertyType.get(
          property.propertyType,
        );
        if (propertyTypeWeight) {
          addSignal(
            Math.round(WEIGHTS.propertyType * propertyTypeWeight),
            'Matches your preferred property type',
          );
        }

        if (
          typeof query.bedrooms === 'number' &&
          property.bedrooms === query.bedrooms
        ) {
          addSignal(
            WEIGHTS.bedrooms,
            'Matches a bedroom count you selected before',
          );
        }

        const bedroomWeight = userSignals.bedrooms.get(property.bedrooms);
        if (bedroomWeight) {
          addSignal(
            Math.round(WEIGHTS.bedrooms * bedroomWeight),
            'Matches your preferred bedroom count',
          );
        }

        const furnishingWeight = userSignals.furnishedStatus.get(
          listing.furnishedStatus,
        );
        if (furnishingWeight) {
          addSignal(
            Math.round(WEIGHTS.furnishing * furnishingWeight),
            'Matches your furnishing preference',
          );
        }

        const favoriteScore = this.getSimilarityScore(
          property,
          userSignals,
          'favorite',
        );
        if (favoriteScore > 0) {
          addSignal(
            Math.round(WEIGHTS.favorite * favoriteScore),
            'Similar to a property you already favorited',
          );
        }

        const viewScore = this.getSimilarityScore(
          property,
          userSignals,
          'view',
        );
        if (viewScore > 0) {
          addSignal(
            Math.round(WEIGHTS.view * viewScore),
            'Similar to a property you viewed recently',
          );
        }

        const bookingScore = this.getSimilarityScore(
          property,
          userSignals,
          'booking',
        );
        if (bookingScore > 0) {
          addSignal(
            Math.round(WEIGHTS.booking * bookingScore),
            'Similar to a property from your booking history',
          );
        }

        const isFavorited = userSignals.favoriteListingIds.has(listing.id);
        const isInterested = userSignals.interestedListingIds.has(listing.id);
        const isNotInterested = userSignals.notInterestedListingIds.has(
          listing.id,
        );
        const viewCount = userSignals.viewedListingCounts.get(listing.id) ?? 0;
        if (isFavorited) {
          addSignal(WEIGHTS.favorite, 'You saved this property to favorites');
        }
        if (isInterested) {
          addSignal(
            WEIGHTS.interested,
            'You marked this property as interested',
          );
        }
        if (viewCount > 0) {
          addSignal(
            Math.min(WEIGHTS.view, viewCount * 2),
            viewCount > 1
              ? `You viewed this property ${viewCount} times`
              : 'You viewed this property',
          );
        }

        const hasPreferenceMatch = reasons.length > 0;
        if (isNotInterested) {
          score = Math.max(0, score - WEIGHTS.notInterestedPenalty);
          addReason(
            'You marked this property not interested; shown because few alternatives matched',
          );
        }
        if (!hasPreferenceMatch) {
          addReason('Recent eligible listing; no preference match data yet');
        }

        const normalizedScore = hasPreferenceMatch
          ? Math.min(100, Math.round(score))
          : null;
        const budgetMin = query.minPrice ?? userSignals.budgetMin;
        const budgetMax = query.maxPrice ?? userSignals.budgetMax;
        const budgetMatch =
          budgetMin === null && budgetMax === null
            ? 0
            : Number(
                property.price >= (budgetMin ?? 0) &&
                  property.price <= (budgetMax ?? Number.MAX_SAFE_INTEGER),
              );
        const featureValue = (map: Map<string, number>, value: string) =>
          map.get(value) ?? 0;
        const mlFeatures: RecommendationMlFeatures = {
          query_city_match: Number(
            Boolean(
              query.city && this.normalize(query.city) === normalizedCity,
            ),
          ),
          query_area_match: Number(
            Boolean(
              query.area && this.normalize(query.area) === normalizedArea,
            ),
          ),
          query_property_type_match: Number(
            Boolean(
              query.propertyType &&
              query.propertyType === property.propertyType,
            ),
          ),
          query_budget_match: Number(
            Boolean(
              (query.minPrice !== undefined || query.maxPrice !== undefined) &&
              property.price >= (query.minPrice ?? 0) &&
              property.price <= (query.maxPrice ?? Number.MAX_SAFE_INTEGER),
            ),
          ),
          query_bedrooms_match: Number(
            Boolean(
              query.bedrooms !== undefined &&
              property.bedrooms === query.bedrooms,
            ),
          ),
          city_match: featureValue(userSignals.city, normalizedCity),
          area_match: featureValue(userSignals.area, normalizedArea),
          property_type_match:
            userSignals.propertyType.get(property.propertyType) ?? 0,
          budget_match: budgetMatch,
          bedrooms_match:
            typeof property.bedrooms === 'number'
              ? (userSignals.bedrooms.get(property.bedrooms) ?? 0)
              : 0,
          furnishing_match:
            userSignals.furnishedStatus.get(listing.furnishedStatus) ?? 0,
          favorite_similarity: favoriteScore,
          view_similarity: viewScore,
          booking_similarity: bookingScore,
          is_favorited: Number(isFavorited),
          is_interested: Number(isInterested),
          view_count: Math.min(5, viewCount),
        };

        return {
          property: {
            id: property.id,
            title: property.title,
            city: property.city ?? '',
            area: property.area ?? '',
            propertyType: property.propertyType,
            price: property.price,
            bedrooms: property.bedrooms,
            furnishedStatus: listing.furnishedStatus,
            verificationStatus: property.verificationStatus,
            isRentraVerified:
              property.verificationStatus === VerificationStatus.APPROVED,
          },
          score: normalizedScore,
          mlScore: undefined as number | undefined,
          mlFeatures,
          reasons: reasons.slice(0, 8),
          userInteraction: userId
            ? {
                favorited: isFavorited,
                feedback: isInterested
                  ? RecommendationFeedbackType.INTERESTED
                  : isNotInterested
                    ? RecommendationFeedbackType.NOT_INTERESTED
                    : null,
                viewedCount: viewCount,
              }
            : undefined,
          createdAt: property.createdAt,
        };
      })
      .sort((left, right) => {
        const leftScore = left.score ?? -1;
        const rightScore = right.score ?? -1;
        if (rightScore !== leftScore) {
          return rightScore - leftScore;
        }
        return (
          new Date(right.createdAt).getTime() -
          new Date(left.createdAt).getTime()
        );
      });

    const startIndex = (sanitizedPage - 1) * sanitizedLimit;
    const accepted = scoredProperties.filter(
      (item) => !userSignals.notInterestedListingIds.has(item.property.id),
    );
    let rankingStrategy = 'RULE_BASED';
    const hasPreferenceSignals = Boolean(
      userSignals.searchCount ||
      userSignals.city.size ||
      userSignals.area.size ||
      userSignals.propertyType.size ||
      userSignals.bedrooms.size ||
      userSignals.furnishedStatus.size ||
      userSignals.favoriteListingIds.size ||
      userSignals.interestedListingIds.size ||
      userSignals.viewedListingCounts.size,
    );
    const hasExplicitQuery = Boolean(
      query.city ||
      query.area ||
      query.propertyType ||
      query.minPrice !== undefined ||
      query.maxPrice !== undefined ||
      query.bedrooms !== undefined,
    );
    if (
      userId &&
      (hasPreferenceSignals || hasExplicitQuery) &&
      this.recommendationMlClient
    ) {
      const mlItems = accepted.slice(0, 100);
      const ranked = await this.recommendationMlClient.rank(
        mlItems.map((item) => item.mlFeatures),
      );
      if (ranked) {
        rankingStrategy = 'ML_LOGISTIC_REGRESSION';
        const indexed = ranked.map((item) => ({
          item: mlItems[item.index],
          score: item.relevanceScore,
        }));
        const mlSorted = indexed
          .sort((left, right) => right.score - left.score)
          .map(({ item, score }) => ({ ...item, mlScore: score }));
        accepted.splice(0, mlItems.length, ...mlSorted);
      }
    }
    const rankedProperties =
      accepted.length < startIndex + sanitizedLimit
        ? [
            ...accepted,
            ...scoredProperties.filter((item) =>
              userSignals.notInterestedListingIds.has(item.property.id),
            ),
          ]
        : accepted;
    const paginatedItems = rankedProperties.slice(
      startIndex,
      startIndex + sanitizedLimit,
    );

    if (userId && paginatedItems.length) {
      try {
        const batchId = randomUUID();
        await this.prisma.recommendationExposure.createMany({
          data: paginatedItems.map(
            ({ property, score, mlFeatures }, index) => ({
              batchId,
              userId,
              listingId: property.id,
              position: startIndex + index + 1,
              matchScore: score,
              mlFeatures,
            }),
          ),
        });
      } catch {
        this.logger.warn(
          'Could not record generated recommendation exposures.',
        );
      }
    }

    return {
      items: paginatedItems.map(
        ({ property, score, mlScore, reasons, userInteraction }) => ({
          property,
          score:
            rankingStrategy === 'ML_LOGISTIC_REGRESSION' &&
            mlScore !== undefined
              ? Math.round(mlScore * 100)
              : score,
          reasons,
          ...(userId ? { userInteraction } : {}),
        }),
      ),
      pagination: {
        page: sanitizedPage,
        limit: sanitizedLimit,
        total: rankedProperties.length,
      },
      strategy: rankingStrategy,
      scoreSemantics:
        rankingStrategy === 'ML_LOGISTIC_REGRESSION'
          ? 'Model relevance score scaled to 0–100; not an accuracy percentage.'
          : 'Explainable rule-based match score.',
      personalized: Boolean(
        userId &&
        (userSignals.searchCount > 0 ||
          userSignals.city.size > 0 ||
          userSignals.area.size > 0 ||
          userSignals.propertyType.size > 0 ||
          userSignals.bedrooms.size > 0 ||
          userSignals.furnishedStatus.size > 0 ||
          userSignals.favoriteListingIds.size > 0 ||
          userSignals.interestedListingIds.size > 0 ||
          userSignals.notInterestedListingIds.size > 0 ||
          userSignals.viewedListingCounts.size > 0),
      ),
    };
  }

  async getPreferences(userId: string) {
    const where = { userId };
    const [searches, searchCount] = await Promise.all([
      this.prisma.listingSearchHistory.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          city: true,
          area: true,
          propertyType: true,
          minRent: true,
          maxRent: true,
          bedrooms: true,
          furnishedStatus: true,
          createdAt: true,
        },
      }),
      this.prisma.listingSearchHistory.count({ where }),
    ]);
    return this.buildPreferenceProfile(searches, searchCount);
  }

  private async getUserHistorySignals(userId: string): Promise<HistorySignals> {
    const [favorites, views, bookings, savedSearches, searches, feedback] =
      await Promise.all([
        this.readOptionalHistory('favorites', () =>
          this.prisma.favorite.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: 30,
            select: {
              listingId: true,
              createdAt: true,
              listing: {
                select: {
                  city: true,
                  area: true,
                  type: true,
                  bedrooms: true,
                },
              },
              property: {
                select: {
                  city: true,
                  area: true,
                  propertyType: true,
                  bedrooms: true,
                },
              },
            },
          }),
        ),
        this.readOptionalHistory('property views', () =>
          this.prisma.propertyView.findMany({
            where: { userId },
            orderBy: { viewedAt: 'desc' },
            take: 30,
            select: {
              listingId: true,
              viewedAt: true,
              property: {
                select: {
                  city: true,
                  area: true,
                  propertyType: true,
                  bedrooms: true,
                },
              },
              listing: {
                select: {
                  city: true,
                  area: true,
                  type: true,
                  bedrooms: true,
                },
              },
            },
          }),
        ),
        this.readOptionalHistory('bookings', () =>
          this.prisma.booking.findMany({
            where: {
              tenantId: userId,
              status: {
                in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED],
              },
            },
            orderBy: { createdAt: 'desc' },
            take: 30,
            select: {
              createdAt: true,
              property: {
                select: {
                  city: true,
                  area: true,
                  propertyType: true,
                  bedrooms: true,
                },
              },
              listing: {
                select: {
                  city: true,
                  area: true,
                  type: true,
                  bedrooms: true,
                },
              },
            },
          }),
        ),
        this.readOptionalHistory('saved searches', () =>
          this.prisma.savedSearch.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: 20,
            select: { createdAt: true, filtersJson: true },
          }),
        ),
        this.readOptionalHistory('listing search history', () =>
          this.prisma.listingSearchHistory.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: 100,
            select: {
              city: true,
              area: true,
              propertyType: true,
              minRent: true,
              maxRent: true,
              bedrooms: true,
              furnishedStatus: true,
              createdAt: true,
            },
          }),
        ),
        this.readOptionalHistory('recommendation feedback', () =>
          this.prisma.recommendationFeedback.findMany({
            where: { userId },
            orderBy: { updatedAt: 'desc' },
            take: 100,
            select: {
              listingId: true,
              type: true,
              updatedAt: true,
              listing: {
                select: {
                  city: true,
                  area: true,
                  type: true,
                  bedrooms: true,
                },
              },
            },
          }),
        ),
      ]);

    const city = new Map<string, number>();
    const area = new Map<string, number>();
    const propertyType = new Map<PropertyType, number>();
    const bedrooms = new Map<number, number>();
    const furnishedStatus = new Map<FurnishedStatus, number>();
    let budget: { value: number; weight: number } | null = null;
    let budgetMinTotal = 0;
    let budgetMinWeight = 0;
    let budgetMaxTotal = 0;
    let budgetMaxWeight = 0;
    const favoriteListingIds = new Set<string>();
    const interestedListingIds = new Set<string>();
    const notInterestedListingIds = new Set<string>();
    const viewedListingCounts = new Map<string, number>();

    for (const favorite of favorites) {
      if (favorite.listingId) favoriteListingIds.add(favorite.listingId);
      const favoriteProperty =
        favorite.property || favorite.listing
          ? {
              city: favorite.property?.city ?? favorite.listing?.city,
              area: favorite.property?.area ?? favorite.listing?.area,
              propertyType:
                favorite.property?.propertyType ?? favorite.listing?.type,
              bedrooms:
                favorite.property?.bedrooms ?? favorite.listing?.bedrooms,
            }
          : null;
      this.applyPropertyActivity(
        city,
        area,
        propertyType,
        bedrooms,
        favoriteProperty,
        favorite.createdAt,
      );
    }

    for (const view of views) {
      if (view.listingId) {
        viewedListingCounts.set(
          view.listingId,
          (viewedListingCounts.get(view.listingId) ?? 0) + 1,
        );
      }
      const viewedProperty =
        view.property || view.listing
          ? {
              city: view.property?.city ?? view.listing?.city,
              area: view.property?.area ?? view.listing?.area,
              propertyType: view.property?.propertyType ?? view.listing?.type,
              bedrooms: view.property?.bedrooms ?? view.listing?.bedrooms,
            }
          : null;
      if (viewedProperty) {
        const weight = this.recencyWeight(view.viewedAt);
        const cityValue = this.normalize(viewedProperty.city);
        const areaValue = this.normalize(viewedProperty.area);
        if (cityValue) this.addFrequencySignal(city, cityValue, weight);
        if (areaValue) this.addFrequencySignal(area, areaValue, weight);
        if (viewedProperty.propertyType) {
          this.addFrequencySignal(
            propertyType,
            viewedProperty.propertyType,
            weight,
          );
        }
        if (typeof viewedProperty.bedrooms === 'number') {
          this.addFrequencySignal(bedrooms, viewedProperty.bedrooms, weight);
        }
      }
    }

    for (const entry of feedback) {
      if (entry.type === RecommendationFeedbackType.NOT_INTERESTED) {
        notInterestedListingIds.add(entry.listingId);
        continue;
      }
      interestedListingIds.add(entry.listingId);
      this.applyPropertyActivity(
        city,
        area,
        propertyType,
        bedrooms,
        entry.listing,
        entry.updatedAt,
      );
    }

    for (const booking of bookings) {
      const bookedProperty =
        booking.property || booking.listing
          ? {
              city: booking.property?.city ?? booking.listing?.city,
              area: booking.property?.area ?? booking.listing?.area,
              propertyType:
                booking.property?.propertyType ?? booking.listing?.type,
              bedrooms: booking.property?.bedrooms ?? booking.listing?.bedrooms,
            }
          : null;
      if (bookedProperty) {
        this.applyPropertyActivity(
          city,
          area,
          propertyType,
          bedrooms,
          bookedProperty,
          booking.createdAt,
        );
      }
    }

    for (const savedSearch of savedSearches) {
      const filters = (savedSearch.filtersJson ?? {}) as Record<
        string,
        unknown
      >;
      const cityPreference = this.normalize(filters.city as string | undefined);
      const areaPreference = this.normalize(filters.area as string | undefined);
      const typePreference = filters.propertyType as PropertyType | undefined;
      const bedroomPreference =
        typeof filters.bedrooms === 'number'
          ? Number(filters.bedrooms)
          : undefined;
      const savedMax = Number(
        filters.maxPrice ?? filters.maxRent ?? filters.budget,
      );
      const budgetValue =
        Number.isFinite(savedMax) && savedMax > 0 ? savedMax : null;

      if (cityPreference) {
        this.addWeightedSignal(
          city,
          cityPreference,
          this.recencyWeight(savedSearch.createdAt),
        );
      }

      if (areaPreference) {
        this.addWeightedSignal(
          area,
          areaPreference,
          this.recencyWeight(savedSearch.createdAt),
        );
      }

      if (
        typePreference &&
        Object.values(PropertyType).includes(typePreference)
      ) {
        this.addWeightedSignal(
          propertyType,
          typePreference,
          this.recencyWeight(savedSearch.createdAt),
        );
      }

      if (typeof bedroomPreference === 'number' && bedroomPreference >= 0) {
        this.addWeightedSignal(
          bedrooms,
          bedroomPreference,
          this.recencyWeight(savedSearch.createdAt),
        );
      }
      if (budgetValue !== null) {
        const weight = this.recencyWeight(savedSearch.createdAt);
        if (!budget || weight > budget.weight)
          budget = { value: budgetValue, weight };
      }
    }

    for (const search of searches) {
      const weight = this.recencyWeight(search.createdAt);
      const cityPreference = this.normalize(search.city);
      const areaPreference = this.normalize(search.area);
      if (cityPreference) this.addFrequencySignal(city, cityPreference, weight);
      if (areaPreference) this.addFrequencySignal(area, areaPreference, weight);
      if (search.propertyType) {
        this.addFrequencySignal(propertyType, search.propertyType, weight);
      }
      if (search.bedrooms !== null) {
        this.addFrequencySignal(bedrooms, search.bedrooms, weight);
      }
      if (search.furnishedStatus) {
        this.addFrequencySignal(
          furnishedStatus,
          search.furnishedStatus,
          weight,
        );
      }
      if (search.minRent !== null) {
        budgetMinTotal += search.minRent * weight;
        budgetMinWeight += weight;
      }
      if (search.maxRent !== null) {
        budgetMaxTotal += search.maxRent * weight;
        budgetMaxWeight += weight;
      }
    }

    const signals: HistorySignals = {
      city,
      area,
      propertyType,
      bedrooms,
      furnishedStatus,
      budgetMin: budgetMinWeight > 0 ? budgetMinTotal / budgetMinWeight : null,
      budgetMax:
        budgetMaxWeight > 0
          ? budgetMaxTotal / budgetMaxWeight
          : (budget?.value ?? null),
      searchCount: searches.length,
      favoriteListingIds,
      interestedListingIds,
      notInterestedListingIds,
      viewedListingCounts,
    };
    this.normalizeSignalMap(signals.city);
    this.normalizeSignalMap(signals.area);
    this.normalizeSignalMap(signals.propertyType);
    this.normalizeSignalMap(signals.bedrooms);
    this.normalizeSignalMap(signals.furnishedStatus);
    return signals;
  }

  private async readOptionalHistory<T>(
    source: string,
    read: () => Promise<T[]>,
  ): Promise<T[]> {
    try {
      return await read();
    } catch (error) {
      const code =
        error instanceof Prisma.PrismaClientKnownRequestError
          ? error.code
          : 'unavailable';
      this.logger.warn(
        `Recommendation preference source ${source} could not be read (${code}); continuing with other available signals.`,
      );
      return [];
    }
  }

  private emptySignals(): HistorySignals {
    return {
      city: new Map<string, number>(),
      area: new Map<string, number>(),
      propertyType: new Map<PropertyType, number>(),
      bedrooms: new Map<number, number>(),
      furnishedStatus: new Map<FurnishedStatus, number>(),
      budgetMin: null,
      budgetMax: null,
      searchCount: 0,
      favoriteListingIds: new Set<string>(),
      interestedListingIds: new Set<string>(),
      notInterestedListingIds: new Set<string>(),
      viewedListingCounts: new Map<string, number>(),
    };
  }

  private buildPreferenceProfile(
    searches: SearchHistoryRow[],
    searchCount: number,
  ) {
    const city = this.summarizePreference(searches, (row) => row.city);
    const area = this.summarizePreference(searches, (row) => row.area);
    const propertyType = this.summarizePreference(
      searches,
      (row) => row.propertyType,
    );
    const bedrooms = this.summarizePreference(searches, (row) => row.bedrooms);
    const furnishedStatus = this.summarizePreference(
      searches,
      (row) => row.furnishedStatus,
    );
    const minRent = this.weightedAverage(searches, (row) => row.minRent);
    const maxRent = this.weightedAverage(searches, (row) => row.maxRent);
    const budgetSearches = searches.filter(
      (row) => row.minRent !== null || row.maxRent !== null,
    ).length;

    return {
      searchCount,
      status: searches.length ? 'GENERATED' : 'INSUFFICIENT_HISTORY',
      preferredCity: city,
      preferredArea: area,
      preferredPropertyType: propertyType,
      rentBudget:
        budgetSearches > 0
          ? {
              minRent,
              maxRent,
              searches: budgetSearches,
            }
          : null,
      preferredBedrooms: bedrooms,
      preferredFurnishedStatus: furnishedStatus,
      generatedAt: new Date().toISOString(),
    };
  }

  private summarizePreference<T extends string | number>(
    searches: SearchHistoryRow[],
    getValue: (search: SearchHistoryRow) => T | null,
  ) {
    const values = new Map<
      string,
      { value: T; searches: number; weight: number; latest: Date }
    >();
    for (const search of searches) {
      const value = getValue(search);
      if (value === null) continue;
      const key = String(value).toLowerCase();
      const current = values.get(key) ?? {
        value,
        searches: 0,
        weight: 0,
        latest: search.createdAt,
      };
      current.searches += 1;
      current.weight += this.recencyWeight(search.createdAt);
      if (search.createdAt > current.latest) current.latest = search.createdAt;
      values.set(key, current);
    }
    const [top] = [...values.values()].sort(
      (left, right) =>
        right.weight - left.weight ||
        right.searches - left.searches ||
        right.latest.getTime() - left.latest.getTime(),
    );
    return top
      ? {
          value: top.value,
          searches: top.searches,
          weightedShare: Number(
            (
              top.weight /
              [...values.values()].reduce((sum, item) => sum + item.weight, 0)
            ).toFixed(2),
          ),
        }
      : null;
  }

  private weightedAverage(
    searches: SearchHistoryRow[],
    getValue: (search: SearchHistoryRow) => number | null,
  ) {
    let weightedTotal = 0;
    let totalWeight = 0;
    for (const search of searches) {
      const value = getValue(search);
      if (value === null) continue;
      const weight = this.recencyWeight(search.createdAt);
      weightedTotal += value * weight;
      totalWeight += weight;
    }
    return totalWeight > 0 ? Math.round(weightedTotal / totalWeight) : null;
  }

  private addFrequencySignal<T extends string | number>(
    map: Map<T, number>,
    key: T,
    weight: number,
  ) {
    map.set(key, (map.get(key) ?? 0) + weight);
  }

  private normalizeSignalMap<T extends string | number>(map: Map<T, number>) {
    const max = Math.max(0, ...map.values());
    if (max === 0) return;
    for (const [key, value] of map) map.set(key, value / max);
  }

  private applyPropertyActivity(
    cityMap: Map<string, number>,
    areaMap: Map<string, number>,
    propertyTypeMap: Map<PropertyType, number>,
    bedroomMap: Map<number, number>,
    property: {
      city?: string | null;
      area?: string | null;
      propertyType?: PropertyType | null;
      bedrooms?: number | null;
    } | null,
    activityAt: Date,
  ) {
    if (!property) {
      return;
    }

    const city = this.normalize(property.city);
    const area = this.normalize(property.area);
    const type = property.propertyType;
    const bedrooms = property.bedrooms;
    const recency = this.recencyWeight(activityAt);

    if (city) {
      this.addWeightedSignal(cityMap, city, recency);
    }
    if (area) {
      this.addWeightedSignal(areaMap, area, recency);
    }
    if (type && Object.values(PropertyType).includes(type)) {
      this.addWeightedSignal(propertyTypeMap, type, recency);
    }
    if (typeof bedrooms === 'number' && bedrooms >= 0) {
      this.addWeightedSignal(bedroomMap, bedrooms, recency);
    }
  }

  private addWeightedSignal<T extends string | number>(
    map: Map<T, number>,
    key: T,
    weight: number,
  ) {
    const current = map.get(key) ?? 0;
    map.set(key, Math.max(current, weight));
  }

  private recencyWeight(date: Date) {
    const ageDays = Math.max(0, (Date.now() - date.getTime()) / 86_400_000);
    if (ageDays <= 7) return 1;
    if (ageDays <= 30) return 0.75;
    if (ageDays <= 90) return 0.55;
    if (ageDays <= 180) return 0.35;
    return 0.2;
  }

  private getSimilarityScore(
    property: {
      city: string | null;
      area: string | null;
      propertyType: PropertyType;
      bedrooms: number | null;
    },
    signals: HistorySignals,
    type: 'favorite' | 'view' | 'booking',
  ) {
    let total = 0;
    const normalizedCity = this.normalize(property.city);
    const normalizedArea = this.normalize(property.area);

    if (normalizedCity && signals.city.get(normalizedCity)) {
      total += signals.city.get(normalizedCity)!;
    }

    if (normalizedArea && signals.area.get(normalizedArea)) {
      total += signals.area.get(normalizedArea)!;
    }

    if (signals.propertyType.get(property.propertyType)) {
      total += signals.propertyType.get(property.propertyType)!;
    }

    if (
      typeof property.bedrooms === 'number' &&
      signals.bedrooms.get(property.bedrooms)
    ) {
      total += signals.bedrooms.get(property.bedrooms)!;
    }

    if (type === 'favorite') {
      return Math.min(1, total / 2.5);
    }

    if (type === 'view') {
      return Math.min(1, total / 2);
    }

    return Math.min(1, total / 3);
  }

  private normalize(value?: string | null) {
    return (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  }
}
