import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import { tokenStore } from './tokenStore';

const emulatorApiUrl =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:3000/api'
    : 'http://localhost:3000/api';
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || emulatorApiUrl;

type RetryConfig = InternalAxiosRequestConfig & { _rentraRetried?: boolean };
let onSessionExpired: (() => void) | undefined;
let refreshInFlight: Promise<string | null> | null = null;

export const setSessionExpiredHandler = (handler?: () => void) => {
  onSessionExpired = handler;
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const accessToken = await tokenStore.get('accessToken');
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryConfig | undefined;
    const url = config?.url ?? '';
    const isAuthRequest =
      /\/auth\/(login|register|register\/verify|login\/verify|refresh|forgot-password|reset-password)/.test(
        url,
      );
    if (
      error.response?.status !== 401 ||
      !config ||
      config._rentraRetried ||
      isAuthRequest
    ) {
      return Promise.reject(error);
    }

    config._rentraRetried = true;
    try {
      if (!refreshInFlight) {
        refreshInFlight = (async () => {
          const refreshToken = await tokenStore.get('refreshToken');
          if (!refreshToken) return null;
          const response = await axios.post<{
            accessToken: string;
            refreshToken: string;
          }>(
            `${API_BASE_URL}/auth/refresh`,
            { refreshToken },
            { timeout: 20_000 },
          );
          await tokenStore.set('accessToken', response.data.accessToken);
          await tokenStore.set('refreshToken', response.data.refreshToken);
          return response.data.accessToken;
        })().finally(() => {
          refreshInFlight = null;
        });
      }
      const nextToken = await refreshInFlight;
      if (!nextToken) throw new Error('No refresh token');
      config.headers.Authorization = `Bearer ${nextToken}`;
      return await api.request(config);
    } catch (refreshError) {
      await tokenStore.clear();
      onSessionExpired?.();
      return Promise.reject(refreshError);
    }
  },
);

export default api;
