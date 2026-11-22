import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { type OwnerData } from '../models/owner.model';
import { ownerApi } from '../controllers/owner.controller';
import { getFormError } from '../models/api-error.model';
import { useOffline } from '../controllers/offline.controller';
import { persistentSession } from '../storage/session';

type OwnerDataContextValue = {
  data: OwnerData | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  selectRanch: (ranchId: number) => void;
};

const OwnerDataContext = createContext<OwnerDataContextValue | null>(null);

export function OwnerDataProvider({ children }: { children: ReactNode }) {
  const { token, user } = useAuth();
  // Al cambiar de modo o terminar una sincronización, los datos se vuelven a leer.
  const { version } = useOffline();
  const [data, setData] = useState<OwnerData | null>(null);
  const [ranchId, setRanchId] = useState<number | undefined>(undefined);
  const [preferenceReady, setPreferenceReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPreferenceReady(false);
    if (!user) {
      setRanchId(undefined);
      return;
    }
    void persistentSession.ranch(user.id).then((storedRanchId) => {
      setRanchId(storedRanchId);
      setPreferenceReady(true);
    });
  }, [user?.id]);

  const load = useCallback(() => {
    if (!token || !user || !preferenceReady) return;
    setLoading(true);
    setError(null);
    ownerApi
      .data(token, ranchId)
      .then((next) => {
        setData(next);
        const resolvedRanchId = Number(next.context?.ranchId);
        if (Number.isInteger(resolvedRanchId) && resolvedRanchId > 0) {
          setRanchId(resolvedRanchId);
          void persistentSession.saveRanch(user.id, resolvedRanchId);
        }
      })
      .catch((caught) => setError(getFormError(caught)))
      .finally(() => setLoading(false));
    // version: recarga cuando cambian los datos locales.
  }, [token, user, preferenceReady, ranchId, version]);

  useEffect(load, [load]);

  return (
    <OwnerDataContext.Provider
      value={{
        data,
        loading,
        error,
        reload: load,
        selectRanch: (nextRanchId) => {
          setRanchId(nextRanchId);
          if (user) void persistentSession.saveRanch(user.id, nextRanchId);
        },
      }}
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
