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
  authEntry: 'Landing' | 'Login';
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
  const [authEntry, setAuthEntry] = useState<'Landing' | 'Login'>('Landing');
  const [loginNotice, setLoginNotice] = useState('');

  useEffect(() => {
    (async () => {
      const [storedToken, storedUser] = await Promise.all([
        persistentSession.token(),
        persistentSession.user(),
      ]);
      setToken(storedToken);
      setUser(storedUser);
      setLoading(false);
    })();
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
    await persistentSession.clear();
    setAuthEntry(options.toLogin ? 'Login' : 'Landing');
    setLoginNotice(options.notice ?? '');
    setToken(null);
    setUser(null);
  };
  const clearLoginNotice = () => setLoginNotice('');

  // Si la suscripción vence con la sesión abierta: el propietario pasa a la pantalla de pago y
  // el colaborador vuelve al login con el aviso del backend.
  useEffect(
    () =>
      onSubscriptionLock((code, message) => {
        if (code === 'SUBSCRIPTION_EXPIRED') {
          setUser((current) => {
            if (!current || current.subscriptionLocked) return current;
            const locked = { ...current, subscriptionLocked: true };
            void persistentSession.saveUser(locked);
            return locked;
          });
          return;
        }
        void persistentSession.clear();
        setAuthEntry('Login');
        setLoginNotice(message);
        setToken(null);
        setUser(null);
      }),
    [],
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loading,
        authEntry,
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
