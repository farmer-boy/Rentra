import api from './client';

export interface SuperiorEntryInput {
  title: string;
  category: string;
  description: string;
}

export interface SuperiorEntry extends SuperiorEntryInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export const superiorAPI = {
  list: async () => (await api.get<SuperiorEntry[]>('/superior')).data,
  create: async (input: SuperiorEntryInput) =>
    (await api.post<SuperiorEntry>('/superior', input)).data,
  update: async (id: string, input: Partial<SuperiorEntryInput>) =>
    (await api.patch<SuperiorEntry>(`/superior/${id}`, input)).data,
  remove: async (id: string) =>
    (await api.delete<{ id: string; deleted: boolean }>(`/superior/${id}`))
      .data,
};
