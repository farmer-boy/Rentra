import { create } from 'zustand';
import type { User, AuthState, Role } from '../types';
import { authAPI } from '../api/auth';
import { setSessionExpiredHandler } from '../api/client';
import { tokenStore } from '../api/tokenStore';

interface AuthStoreState extends AuthState {
  isLoading: boolean;
  initializeAuth: () => Promise<void>;
  clearSession: () => Promise<void>;
  activeWorkspace: Role | null;
  setActiveWorkspace: (role: Role) => void;
}

export const useAuthStore = create<AuthStoreState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,
  activeWorkspace: null,
  setActiveWorkspace: (role) => set({ activeWorkspace: role }),

  initializeAuth: async () => {
    try {
      const token = await tokenStore.get('accessToken');
      const refreshToken = await tokenStore.get('refreshToken');
      if (!token && !refreshToken) {
        set({ isLoading: false });
        return;
      }
      const user = await authAPI.getMe();
      const currentToken = await tokenStore.get('accessToken');
      set({
        user,
        token: currentToken,
        isAuthenticated: true,
        isLoading: false,
        activeWorkspace: user.role,
      });
    } catch (error) {
      await tokenStore.clear();
      set({
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        activeWorkspace: null,
      });
    }
  },

  login: async (user: User, token: string, refreshToken?: string) => {
    try {
      await tokenStore.set('accessToken', token);
      if (refreshToken) await tokenStore.set('refreshToken', refreshToken);
      await tokenStore.set('user', JSON.stringify(user));
      set({
        user,
        token,
        isAuthenticated: true,
        activeWorkspace: user.role,
      });
    } catch (error) {
      console.error('Error logging in:', error);
      throw error;
    }
  },

  logout: async () => {
    try {
      await authAPI.logout();
    } finally {
      set({
        user: null,
        token: null,
        isAuthenticated: false,
        activeWorkspace: null,
      });
    }
  },

  clearSession: async () => {
    await tokenStore.clear();
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      activeWorkspace: null,
    });
  },
}));

setSessionExpiredHandler(() => {
  void useAuthStore.getState().clearSession();
});
