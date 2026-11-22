import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { type PlatformAdminData } from '../models/admin.model';
import { adminApi } from '../controllers/admin.controller';

type AdminDataContextValue = {
  data: PlatformAdminData | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
};

const AdminDataContext = createContext<AdminDataContextValue | null>(null);

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [data, setData] = useState<PlatformAdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    adminApi
      .data(token)
      .then(setData)
      .catch(() => setError('No se pudo cargar la información de la plataforma.'))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(load, [load]);

  return (
    <AdminDataContext.Provider value={{ data, loading, error, reload: load }}>
      {children}
    </AdminDataContext.Provider>
  );
}

export function useAdminData() {
  const ctx = useContext(AdminDataContext);
  if (!ctx) throw new Error('useAdminData debe usarse dentro de AdminDataProvider');
  return ctx;
}
