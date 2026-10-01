import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { ownerApi, type OwnerData } from '../services/owner/owner.api';

type OwnerDataContextValue = {
  data: OwnerData | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  selectRanch: (ranchId: number) => void;
};

const OwnerDataContext = createContext<OwnerDataContextValue | null>(null);

export function OwnerDataProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [data, setData] = useState<OwnerData | null>(null);
  const [ranchId, setRanchId] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    ownerApi
      .data(token, ranchId)
      .then(setData)
      .catch(() => setError('No se pudo cargar la información del rancho.'))
      .finally(() => setLoading(false));
  }, [token, ranchId]);

  useEffect(load, [load]);

  return (
    <OwnerDataContext.Provider
      value={{ data, loading, error, reload: load, selectRanch: setRanchId }}
    >
      {children}
    </OwnerDataContext.Provider>
  );
}

export function useOwnerData() {
  const ctx = useContext(OwnerDataContext);
  if (!ctx) throw new Error('useOwnerData debe usarse dentro de OwnerDataProvider');
  return ctx;
}
