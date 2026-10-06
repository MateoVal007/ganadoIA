import type { AuthUser } from './auth.model';

const SESSION_KEYS = ['accessToken', 'authUser', 'ownerRanch'] as const;

function read(key: (typeof SESSION_KEYS)[number]) {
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
  token: () => read('accessToken'),
  user(): AuthUser | null {
    try {
      const value = read('authUser');
      return value ? (JSON.parse(value) as AuthUser) : null;
    } catch {
      return null;
    }
  },
  ranch<T = unknown>(): T | null {
    try {
      const value = read('ownerRanch');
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
  saveRanch(ranch: unknown) {
    localStorage.setItem('ownerRanch', JSON.stringify(ranch));
  },
  clear() {
    SESSION_KEYS.forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });
    sessionStorage.removeItem('onboardingDraft');
  },
};
