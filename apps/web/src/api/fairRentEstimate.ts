import api from './client';

export interface FairRentEstimateInput {
  city: string;
  area: string;
  bedrooms: number;
  bathrooms: number;
  sizeMarla: number;
  furnished: boolean;
  propertyType?: string;
  listedRent?: number;
}

export interface FairRentEstimateResult {
  fair_rent: number;
  badge: 'Fair' | 'Overpriced' | 'Good deal' | null;
  confidence_range: { lower: number; upper: number };
  notice: string;
}

export const fairRentEstimateAPI = {
  estimate: async (input: FairRentEstimateInput) =>
    (
      await api.post<FairRentEstimateResult>(
        '/listings/estimate-rent',
        input,
      )
    ).data,
};
