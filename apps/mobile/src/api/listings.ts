import { api } from './client';

export interface MobileListing {
  id: string;
  title: string;
  description?: string | null;
  city: string;
  area: string;
  address?: string;
  type: string;
  rent: number;
  rentalDuration?: string;
  bedrooms?: number;
  bathrooms?: number;
  sqft?: number;
  latitude?: number | null;
  longitude?: number | null;
  photos?: string[];
  images?: Array<{ id?: string; url: string; altText?: string | null }>;
  amenities?: Array<{ amenity?: { name: string }; name?: string }>;
  availability?: string;
  isRentraVerified?: boolean;
  landlord?: {
    id: string;
    fullName: string;
    isVerified?: boolean;
    trustScore?: number;
  };
  property?: { id: string } | null;
}

export interface ListingSearchResponse {
  data: MobileListing[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const listingsAPI = {
  search: async (params: Record<string, string | number | undefined>) =>
    (await api.get<ListingSearchResponse>('/listings', { params })).data,
  featured: async () =>
    (await api.get<{ data: MobileListing[] }>('/listings/featured')).data.data,
  mine: async () =>
    (
      await api.get<{ data: MobileListing[]; pagination: { total: number } }>(
        '/listings/landlord/my-listings',
        { params: { page: 1, limit: 100 } },
      )
    ).data,
  landlordAnalytics: async () =>
    (
      await api.get<{
        viewsThisMonth: number;
        favorites: number;
        requests: number;
      }>('/listings/landlord/analytics')
    ).data,
  getById: async (id: string) =>
    (
      await api.get<{ data: MobileListing }>(
        `/listings/${encodeURIComponent(id)}`,
      )
    ).data.data,
};
