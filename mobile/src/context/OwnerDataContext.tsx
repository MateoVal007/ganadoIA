import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { ownerApi, type OwnerData } from '../services/owner/owner.api';
import { getFormError } from '../services/api/client';
import { useOffline } from '../services/offline/useOffline';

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
  // Al cambiar de modo o terminar una sincronización, los datos se vuelven a leer.
  const { version } = useOffline();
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
      .catch((caught) => setError(getFormError(caught)))
      .finally(() => setLoading(false));
    // version: recarga cuando cambian los datos locales.
  }, [token, ranchId, version]);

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
