import type { AuthUser } from './auth.model';

const SESSION_KEYS = ['accessToken', 'authUser'] as const;
const LEGACY_RANCH_KEY = 'ownerRanch';
const ranchKey = (userId: number) => `ownerRanch:${userId}`;

function read(key: string) {
  const persistent = localStorage.getItem(key);
  if (persistent !== null) return persistent;
  const previous = sessionStorage.getItem(key);
  if (previous !== null) {
    localStorage.setItem(key, previous);
    sessionStorage.removeItem(key);
  }
  return previous;
}

export const persistentSession = {
  takeLoginNotice() {
    const notice = sessionStorage.getItem('loginNotice') ?? '';
    sessionStorage.removeItem('loginNotice');
    return notice;
  },
  token: () => read('accessToken'),
  user(): AuthUser | null {
    try {
      const value = read('authUser');
      return value ? (JSON.parse(value) as AuthUser) : null;
    } catch {
      return null;
    }
  },
  ranch<T = unknown>(userId: number): T | null {
    try {
      const key = ranchKey(userId);
      let value = read(key);
      // Compatibilidad con sesiones guardadas antes de separar la preferencia por usuario.
      if (!value) {
        value = read(LEGACY_RANCH_KEY);
        if (value) {
          localStorage.setItem(key, value);
          localStorage.removeItem(LEGACY_RANCH_KEY);
          sessionStorage.removeItem(LEGACY_RANCH_KEY);
        }
      }
      return value ? (JSON.parse(value) as T) : null;
    } catch {
      return null;
    }
  },
  save(accessToken: string, user: AuthUser) {
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('authUser', JSON.stringify(user));
  },
  saveUser(user: AuthUser) {
    localStorage.setItem('authUser', JSON.stringify(user));
  },
  saveRanch(userId: number, ranch: unknown) {
    localStorage.setItem(ranchKey(userId), JSON.stringify(ranch));
  },
  clear() {
    SESSION_KEYS.forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });
    localStorage.removeItem(LEGACY_RANCH_KEY);
    sessionStorage.removeItem(LEGACY_RANCH_KEY);
    sessionStorage.removeItem('onboardingDraft');
  },
};
