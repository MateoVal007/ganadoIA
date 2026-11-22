import { offlineDb } from '../services/offline/database';
import { serverRequest } from '../services/api/http';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { persistentSession } from '../storage/session';
import { onSubscriptionLock } from '../services/api/client';
import { offlineStore, userIdFromToken } from '../services/offline/store';
import type { AuthUser } from '../types/auth';

type LogoutOptions = { toLogin?: boolean; notice?: string };

type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  /** Pantalla con la que abre el flujo público: la landing o, tras salir del pago, el login. */
  //authEntry: 'Landing' | 'Login';
  login: (token: string, user: AuthUser) => Promise<void>;
  updateUser: (user: AuthUser) => Promise<void>;
  logout: (options?: LogoutOptions) => Promise<void>;
  /** Aviso pendiente para el login (por ejemplo, suscripción del rancho vencida). */
  loginNotice: string;
  clearLoginNotice: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loginNotice, setLoginNotice] = useState('');

  useEffect(() => {
    (async () => {
      const [storedToken, storedUser] = await Promise.all([
        persistentSession.token(),
        persistentSession.user(),
      ]);
      if (storedToken && storedUser && userIdFromToken(storedToken) === storedUser.id) {
        setToken(storedToken);
        setUser(storedUser);
      }
    })()
      .catch(() => setLoginNotice('Inicia sesión para continuar.'))
      .finally(() => setLoading(false));
  }, []);

  // Los datos guardados en el teléfono (modo sin conexión) son de cada cuenta.
  useEffect(() => {
    void offlineStore.load(userIdFromToken(token));
  }, [token]);

  const login = async (accessToken: string, nextUser: AuthUser) => {
    await persistentSession.save(accessToken, nextUser);
    setToken(accessToken);
    setUser(nextUser);
  };
  const updateUser = async (nextUser: AuthUser) => {
    await persistentSession.saveUser(nextUser);
    setUser(nextUser);
  };
  const logout = async (options: LogoutOptions = {}) => {
    if (token)
      void serverRequest('/auth/logout', { method: 'POST', token, timeoutMs: 5000 }).catch(
        () => undefined,
      );
    await persistentSession.clear();
    if (user) await offlineDb.clearCache(user.id).catch(() => undefined);
    setLoginNotice(options.notice ?? '');
    setToken(null);
    setUser(null);
  };
  const clearLoginNotice = () => setLoginNotice('');

  // Si la suscripción vence, la sesión se conserva y el acceso queda limitado hasta la renovación.
  useEffect(
    () =>
      onSubscriptionLock((_code, message) => {
        setUser((current) => {
          if (!current || current.subscriptionLocked) return current;
          const locked = { ...current, subscriptionLocked: true };
          void persistentSession.saveUser(locked);
          return locked;
        });
        setLoginNotice(message);
      }),
    [],
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loading,
        // authEntry,
        login,
        updateUser,
        logout,
        loginNotice,
        clearLoginNotice,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
