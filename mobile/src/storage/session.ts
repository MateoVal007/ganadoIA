import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AuthUser } from '../types/auth';

const KEYS = { token: 'accessToken', user: 'authUser' } as const;
const ranchKey = (userId: number) => `ownerRanch:${userId}`;

export const persistentSession = {
  async token() {
    if (Platform.OS === 'web') return AsyncStorage.getItem(KEYS.token);
    const current = await SecureStore.getItemAsync(KEYS.token);
    if (current) return current;
    // Migra la sesión que guardaron versiones anteriores del móvil.
    const legacy = await AsyncStorage.getItem(KEYS.token);
    if (legacy) {
      await SecureStore.setItemAsync(KEYS.token, legacy);
      await AsyncStorage.removeItem(KEYS.token);
    }
    return legacy;
  },
  async user(): Promise<AuthUser | null> {
    const raw = await AsyncStorage.getItem(KEYS.user);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  },
  async save(accessToken: string, user: AuthUser) {
    if (Platform.OS === 'web') await AsyncStorage.setItem(KEYS.token, accessToken);
    else {
      await SecureStore.setItemAsync(KEYS.token, accessToken);
      await AsyncStorage.removeItem(KEYS.token);
    }
    await AsyncStorage.setItem(KEYS.user, JSON.stringify(user));
  },
  saveUser: (user: AuthUser) => AsyncStorage.setItem(KEYS.user, JSON.stringify(user)),
  async ranch(userId: number): Promise<number | undefined> {
    const raw = await AsyncStorage.getItem(ranchKey(userId));
    const ranchId = Number(raw);
    return Number.isInteger(ranchId) && ranchId > 0 ? ranchId : undefined;
  },
  saveRanch: (userId: number, ranchId: number) =>
    AsyncStorage.setItem(ranchKey(userId), String(ranchId)),
  async clear() {
    await AsyncStorage.multiRemove([KEYS.token, KEYS.user]);
    if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(KEYS.token);
  },
};
