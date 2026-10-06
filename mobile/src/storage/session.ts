import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AuthUser } from '../types/auth';

const KEYS = { token: 'accessToken', user: 'authUser' } as const;
const ranchKey = (userId: number) => `ownerRanch:${userId}`;

export const persistentSession = {
  token: () => AsyncStorage.getItem(KEYS.token),
  async user(): Promise<AuthUser | null> {
    const raw = await AsyncStorage.getItem(KEYS.user);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  },
  async save(accessToken: string, user: AuthUser) {
    await AsyncStorage.multiSet([
      [KEYS.token, accessToken],
      [KEYS.user, JSON.stringify(user)],
    ]);
  },
  saveUser: (user: AuthUser) => AsyncStorage.setItem(KEYS.user, JSON.stringify(user)),
  async ranch(userId: number): Promise<number | undefined> {
    const raw = await AsyncStorage.getItem(ranchKey(userId));
    const ranchId = Number(raw);
    return Number.isInteger(ranchId) && ranchId > 0 ? ranchId : undefined;
  },
  saveRanch: (userId: number, ranchId: number) =>
    AsyncStorage.setItem(ranchKey(userId), String(ranchId)),
  clear: () => AsyncStorage.multiRemove([KEYS.token, KEYS.user]),
};
