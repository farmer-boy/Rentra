import { api } from './client';
import type {
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  User,
} from '../types';
import { tokenStore } from './tokenStore';

const normalizeUser = (user: User): User => {
  const roles = user.roles ?? [user.role ?? 'TENANT'];
  return {
    ...user,
    roles,
    role: user.role ?? roles[0] ?? 'TENANT',
  };
};

const persistSession = async (
  response: AuthResponse,
): Promise<AuthResponse> => {
  const user = normalizeUser(response.user);
  await tokenStore.set('accessToken', response.accessToken);
  if (response.refreshToken)
    await tokenStore.set('refreshToken', response.refreshToken);
  await tokenStore.set('user', JSON.stringify(user));
  return { ...response, user };
};

export const authAPI = {
  register: async (
    data: RegisterRequest,
  ): Promise<{ message: string; email: string }> => {
    const response = await api.post<{ message: string; email: string }>(
      '/auth/register',
      {
        fullName: data.username, // Backend expects fullName, mobile has username
        email: data.email,
        phone: data.phone,
        cnic: data.cnic || undefined,
        password: data.password,
      },
    );
    return response.data;
  },

  verifyRegistration: async (email: string, code: string) => {
    const response = await api.post<AuthResponse>('/auth/register/verify', {
      email,
      code,
    });
    return persistSession(response.data);
  },

  resendRegistrationCode: async (email: string) =>
    (
      await api.post<{ message: string }>('/auth/register/resend-code', {
        email,
      })
    ).data,

  login: async (data: LoginRequest) =>
    (
      await api.post<{
        message: string;
        email: string;
        loginVerificationRequired: true;
      }>('/auth/login', data)
    ).data,

  verifyLoginCode: async (email: string, code: string) => {
    const response = await api.post<AuthResponse>('/auth/login/verify', {
      email,
      code,
    });
    return persistSession(response.data);
  },

  getMe: async (): Promise<User> => {
    const response = await api.get<User>('/auth/me');
    return normalizeUser(response.data);
  },

  logout: async () => {
    try {
      const refreshToken = await tokenStore.get('refreshToken');
      if (refreshToken) {
        await api.post('/auth/logout', { refreshToken });
      }
    } finally {
      await tokenStore.clear();
    }
  },

  requestPasswordReset: async (email: string) =>
    (await api.post<{ message: string }>('/auth/forgot-password', { email }))
      .data,
  resetPassword: async (token: string, password: string) =>
    (
      await api.post<{ message: string }>('/auth/reset-password', {
        token,
        password,
      })
    ).data,
};
