import type { OwnerData } from '../../models/owner-dashboard.model';

export type Notice = { kind: 'success' | 'error'; message: string };

export type ModuleActionProps = {
  data: OwnerData;
  canWrite: boolean;
  onChanged: () => void;
  notify: (toast: { kind: 'success' | 'error'; message: string }) => void;
};
