import { useEffect, useRef, useState } from 'react';
import { ownerDashboardApi } from './owner-dashboard.controller';
import type { OwnerData } from '../models/owner-dashboard.model';
import type { AuthUser } from '../models/auth.model';
import { persistentSession } from '../models/session.model';
import { num, text } from '../utils/owner-format';
import { getFormError } from './form-error.controller';

const empty: OwnerData = {
  context: null,
  ranches: [],
  breeds: [],
  animals: [],
  zones: [],
  weights: [],
  movements: [],
  treatments: [],
  vaccinations: [],
  inventory: [],
  finances: [],
  notifications: [],
  collaborators: [],
  vaccines: [],
  vaccineCatalog: [],
  financialCategories: [],
  fieldReports: [],
  feedingPlans: [],
  feedingRecords: [],
  pendingInvitations: [],
  subscription: null,
};

export function useOwnerDashboard(user: AuthUser | null) {
  const [data, setData] = useState<OwnerData>(empty),
    [selectedRanch, setSelectedRanch] = useState<number | undefined>(
      () =>
        (user ? num(persistentSession.ranch<{ ranchId?: number }>(user.id)?.ranchId) : 0) ||
        undefined,
    ),
    [plans, setPlans] = useState<Array<Record<string, unknown>>>([]),
    [loading, setLoading] = useState(true),
    [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const latestLoad = useRef(0);
  const load = (ranchId = selectedRanch) => {
    const request = ++latestLoad.current;
    setLoading(true);
    ownerDashboardApi
      .data(ranchId)
      .then(
        async (d) =>
          [d, await ownerDashboardApi.plans(text(d.context?.country, 'Bolivia'))] as const,
      )
      .then(([d, p]) => {
        if (request !== latestLoad.current) return;
        setData(d);
        setPlans(p);
        const resolvedRanchId = num(d.context?.ranchId);
        if (resolvedRanchId && user) {
          setSelectedRanch(resolvedRanchId);
          persistentSession.saveRanch(user.id, { ranchId: resolvedRanchId });
        }
      })
      .catch(() => {
        if (request === latestLoad.current)
          setToast({ kind: 'error', message: 'No se pudieron recuperar los datos de la base.' });
      })
      .finally(() => {
        if (request === latestLoad.current) setLoading(false);
      });
  };
  // La carga inicial conserva el rancho persistido; los cambios posteriores llaman load explícitamente.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, []);
  useEffect(() => {
    const refreshNotifications = () => {
      void ownerDashboardApi
        .notifications()
        .then((notifications) => setData((current) => ({ ...current, notifications })))
        .catch(() => undefined);
    };
    const timer = window.setInterval(refreshNotifications, 10_000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  const selectRanch = (ranchId: number) => {
    setSelectedRanch(ranchId);
    if (user) persistentSession.saveRanch(user.id, { ranchId });
    load(ranchId);
  };
  const markRead = () =>
    ownerDashboardApi
      .markNotificationsRead()
      .then((r) => {
        setToast({ kind: 'success', message: r.message });
        load();
      })
      .catch(() =>
        setToast({ kind: 'error', message: 'No se pudieron actualizar las notificaciones.' }),
      );
  const respondInvitation = (invitationId: number, accept: boolean) =>
    ownerDashboardApi
      .respondInvitation(invitationId, accept)
      .then((result) => {
        setToast({ kind: 'success', message: result.message });
        load();
      })
      .catch((error) => setToast({ kind: 'error', message: getFormError(error) }));
  return {
    data,
    plans,
    selectedRanch,
    loading,
    toast,
    setToast,
    load,
    selectRanch,
    markRead,
    respondInvitation,
  };
}
