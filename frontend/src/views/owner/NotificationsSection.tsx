import type { OwnerData } from '../../models/owner-dashboard.model';
import styles from './OwnerDashboard.module.css';
import { CheckCircle2, Bell } from 'lucide-react';
import { Card, Status, Empty } from './DashboardWidgets';
import { text } from '../../utils/owner-format';

export function Notificaciones({ data, onRead }: { data: OwnerData; onRead: () => void }) {
  return (
    <>
      <div className={styles.actions}>
        <button type="button" onClick={onRead}>
          <CheckCircle2 size={17} />
          Marcar todas como leídas
        </button>
      </div>
      {data.notifications.length ? (
        data.notifications.map((n) => (
          <Card className={n.isRead ? styles.read : ''} key={text(n.id)}>
            <div className={styles.notification}>
              <Bell />
              <div>
                <strong>{text(n.title)}</strong>
                <span>{text(n.body)}</span>
              </div>
              {!n.isRead && <Status>Nueva</Status>}
            </div>
          </Card>
        ))
      ) : (
        <Card>
          <Empty label="No tienes notificaciones." />
        </Card>
      )}
    </>
  );
}
