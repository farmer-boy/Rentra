import api from './client';

export const aiAPI = {
  parseSearch: async (query: string) =>
    (await api.post('/ai/search/parse', { query, consent: true })).data,
  listingCopy: async (data: Record<string, unknown>) =>
    (await api.post('/ai/listing/copy', { ...data, consent: true })).data,
  scanListing: async (id: string) =>
    (
      await api.post(`/ai/listing/${encodeURIComponent(id)}/scan`, {
        consent: true,
      })
    ).data,
  rentGuidance: async (data: Record<string, unknown>) =>
    (await api.post('/ai/rent/guidance', { ...data, consent: true })).data,
  recommendations: async () =>
    (await api.post('/ai/recommendations', { consent: true })).data,
  explainAgreement: async (id: string) =>
    (
      await api.post(`/ai/agreement/${encodeURIComponent(id)}/explain`, {
        consent: true,
      })
    ).data,
  draftReply: async (id: string, intent: string) =>
    (
      await api.post(`/ai/chat/${encodeURIComponent(id)}/draft`, {
        intent,
        consent: true,
      })
    ).data,
  triageMaintenance: async (subject: string, description: string) =>
    (
      await api.post('/ai/maintenance/triage', {
        subject,
        description,
        consent: true,
      })
    ).data,
  reviewSummary: async () =>
    (await api.post('/ai/reviews/summary', { consent: true })).data,
  adminRisk: async (id: string) =>
    (
      await api.post(`/ai/admin/listing/${encodeURIComponent(id)}/risk`, {
        consent: true,
      })
    ).data,
};
