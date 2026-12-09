import { api } from './client';

export interface MobileRentalRequest {
  id: string;
  status: string;
  moveInDate?: string | null;
  duration?: number | null;
  occupants?: number;
  message?: string | null;
  createdAt: string;
  listing?: {
    id: string;
    title: string;
    city?: string;
    area?: string;
    rent?: number;
  };
  property?: {
    id: string;
    title: string;
    city?: string;
    area?: string;
    rent?: number;
  };
  landlord?: { fullName: string };
  tenant?: {
    id: string;
    fullName: string;
    trustScore?: number;
    isVerified?: boolean;
  };
}

export interface CreateRentalRequestInput {
  moveInDate?: string;
  duration?: number;
  occupants: number;
  message?: string;
}

export const rentalRequestsAPI = {
  mine: async () =>
    (await api.get<MobileRentalRequest[]>('/rental-requests/my')).data,
  received: async () =>
    (await api.get<MobileRentalRequest[]>('/rental-requests/received')).data,
  create: async (propertyId: string, input: CreateRentalRequestInput) =>
    (
      await api.post(
        `/properties/${encodeURIComponent(propertyId)}/rental-requests`,
        input,
      )
    ).data,
  accept: async (id: string) =>
    (await api.patch(`/rental-requests/${encodeURIComponent(id)}/accept`, {}))
      .data,
  reject: async (id: string) =>
    (await api.patch(`/rental-requests/${encodeURIComponent(id)}/reject`, {}))
      .data,
};
