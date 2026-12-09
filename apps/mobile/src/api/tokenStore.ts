import { Platform } from 'react-native';

const keyPrefix = 'rentra.';
let secureStore: typeof import('expo-secure-store') | null = null;
if (Platform.OS !== 'web') {
  try {
    secureStore = require('expo-secure-store');
  } catch {
    secureStore = null;
  }
}

const webStorage = () =>
  typeof localStorage === 'undefined' ? null : localStorage;

export const tokenStore = {
  async get(key: 'accessToken' | 'refreshToken' | 'user') {
    try {
      if (Platform.OS === 'web') return webStorage()?.getItem(key) ?? null;
      return secureStore
        ? await secureStore.getItemAsync(`${keyPrefix}${key}`)
        : null;
    } catch {
      return null;
    }
  },
  async set(key: 'accessToken' | 'refreshToken' | 'user', value: string) {
    if (Platform.OS === 'web') {
      webStorage()?.setItem(key, value);
      return;
    }
    if (!secureStore)
      throw new Error('Secure token storage is unavailable on this device.');
    await secureStore.setItemAsync(`${keyPrefix}${key}`, value);
  },
  async remove(key: 'accessToken' | 'refreshToken' | 'user') {
    if (Platform.OS === 'web') {
      webStorage()?.removeItem(key);
      return;
    }
    if (secureStore) await secureStore.deleteItemAsync(`${keyPrefix}${key}`);
  },
  async clear() {
    await Promise.all(
      ['accessToken', 'refreshToken', 'user'].map((key) =>
        this.remove(key as 'accessToken' | 'refreshToken' | 'user'),
      ),
    );
  },
};
