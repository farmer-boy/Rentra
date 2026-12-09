import api from './client';

export const viewingAPI = {
  list: async <T = unknown[]>(): Promise<T> =>
    (await api.get<T>('/viewings/my')).data,
  request: async (data: {
    listingId: string;
    scheduledAt: string;
    note?: string;
  }) => (await api.post('/viewings', data)).data,
  respond: async (
    id: string,
    status: 'CONFIRMED' | 'DECLINED',
    note?: string,
  ) => (await api.patch(`/viewings/${id}/respond`, { status, note })).data,
  cancel: async (id: string) =>
    (await api.patch(`/viewings/${id}/cancel`)).data,
};

export type AreaInsights = {
  source: string;
  city: string;
  listingCount: number;
  overall: {
    listingCount: number;
    rentMedian: number | null;
    rentMin: number | null;
    rentMax: number | null;
    utilitiesMedian: number | null;
    commonAmenities: Array<{ name: string; count: number }>;
  };
  areas: Array<{
    name: string;
    listingCount: number;
    rentMedian: number | null;
    rentMin: number | null;
    rentMax: number | null;
    utilitiesMedian: number | null;
    commonAmenities: Array<{ name: string; count: number }>;
  }>;
};

export const areaInsightsAPI = {
  get: async (city: string, area?: string) =>
    (
      await api.get<AreaInsights>('/listings/area-insights', {
        params: { city, ...(area ? { area } : {}) },
      })
    ).data,
};

export type DepositEntry = {
  id: string;
  type: 'DEPOSIT_RECEIVED' | 'DEPOSIT_RETURNED' | 'DEDUCTION';
  amount: number;
  status: string;
  note?: string | null;
  createdAt: string;
  actorId: string;
  actor: { fullName: string };
  confirmedBy?: { fullName: string } | null;
};
export const depositLedgerAPI = {
  list: async (agreementId: string) =>
    (await api.get<DepositEntry[]>(`/deposit-ledger/agreements/${agreementId}`))
      .data,
  add: async (
    agreementId: string,
    data: { type: DepositEntry['type']; amount: number; note?: string },
  ) => (await api.post(`/deposit-ledger/agreements/${agreementId}`, data)).data,
  confirm: async (id: string) =>
    (await api.patch(`/deposit-ledger/${id}/confirm`)).data,
  dispute: async (id: string) =>
    (await api.patch(`/deposit-ledger/${id}/dispute`)).data,
};
