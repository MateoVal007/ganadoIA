import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AuthUser } from '../types/auth';

const KEYS = { token: 'accessToken', user: 'authUser' } as const;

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
  clear: () => AsyncStorage.multiRemove([KEYS.token, KEYS.user]),
};