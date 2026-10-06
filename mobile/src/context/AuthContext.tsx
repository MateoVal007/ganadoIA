import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { persistentSession } from '../storage/session';
import type { AuthUser } from '../types/auth';

type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  login: (token: string, user: AuthUser) => Promise<void>;
  updateUser: (user: AuthUser) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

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

  const login = async (accessToken: string, nextUser: AuthUser) => {
    await persistentSession.save(accessToken, nextUser);
    setToken(accessToken);
    setUser(nextUser);
  };
  const updateUser = async (nextUser: AuthUser) => {
    await persistentSession.saveUser(nextUser);
    setUser(nextUser);
  };
  const logout = async () => {
    await persistentSession.clear();
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ token, user, loading, login, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}