import api from './client';

export interface RecommendationQuery {
  city?: string;
  area?: string;
  propertyType?: string;
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  page?: number;
  limit?: number;
}

export interface PersonalizedRecommendation {
  property: {
    id: string;
    title: string;
    city: string;
    area: string;
    propertyType: string;
    price: number;
    bedrooms: number;
    furnishedStatus: string;
    isRentraVerified: boolean;
  };
  score: number | null;
  reasons: string[];
  userInteraction?: {
    favorited: boolean;
    feedback: 'INTERESTED' | 'NOT_INTERESTED' | null;
    viewedCount: number;
  };
}

export type RecommendationInteractionType =
  | 'VIEWED'
  | 'FAVORITED'
  | 'INTERESTED'
  | 'NOT_INTERESTED';

export interface RecommendationInteraction {
  listingId: string | null;
  title: string | null;
  type: RecommendationInteractionType;
  occurredAt: string;
}

export interface RecommendationResponse {
  items: PersonalizedRecommendation[];
  pagination: { page: number; limit: number; total: number };
  strategy: string;
  personalized: boolean;
}

export const recommendationsAPI = {
  list: async (params: RecommendationQuery = {}) =>
    (await api.get<RecommendationResponse>('/recommendations', { params }))
      .data,
  recordInteraction: async (
    listingId: string,
    type: RecommendationInteractionType,
  ) =>
    (await api.post(`/recommendations/${listingId}/interactions`, { type }))
      .data,
  clearFeedback: async (listingId: string) =>
    (await api.delete(`/recommendations/${listingId}/interactions/feedback`))
      .data,
  history: async (limit = 50) =>
    (
      await api.get<RecommendationInteraction[]>(
        '/recommendations/interactions',
        { params: { limit } },
      )
    ).data,
};
