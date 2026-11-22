import type { ReactNode, HTMLAttributes } from 'react';
import styles from './OwnerDashboard.module.css';
import { type LucideIcon, Boxes } from 'lucide-react';
import { statusLabels } from '../../utils/owner-format';

export function Card({
  children,
  className = '',
  ...rest
}: { children: ReactNode; className?: string } & HTMLAttributes<HTMLElement>) {
  return (
    <section className={`${styles.card} ${className}`} {...rest}>
      {children}
    </section>
  );
}

export function Metric({
  label,
  value,
  Icon,
  note,
}: {
  label: string;
  value: string;
  Icon: LucideIcon;
  note?: string;
}) {
  return (
    <Card>
      <Icon className={styles.metricIcon} />
      <small>{label}</small>
      <strong className={styles.metricValue}>{value}</strong>
      {note && <span className={styles.muted}>{note}</span>}
    </Card>
  );
}

export function Metrics({ children }: { children: ReactNode }) {
  return <div className={styles.metrics}>{children}</div>;
}

export function Empty({ label }: { label: string }) {
  return (
    <div className={styles.empty}>
      <Boxes />
      <strong>Sin registros</strong>
      <span>{label}</span>
    </div>
  );
}

export function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  if (!rows.length)
    return <Empty label="Este módulo todavía no tiene información en la base de datos." />;
  return (
    <div className={styles.tableWrap}>
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const statusTone: Record<string, string> = {
  ACTIVE: 'statusSuccess',
  HEALTHY: 'statusSuccess',
  COMPLETED: 'statusSuccess',
  APPROVED: 'statusSuccess',
  AVAILABLE: 'statusSuccess',
  DISPONIBLE: 'statusSuccess',
  TRIAL: 'statusInfo',
  IN_TREATMENT: 'statusInfo',
  TRANSFERRED: 'statusInfo',
  NEW: 'statusInfo',
  NUEVA: 'statusInfo',
  PENDING: 'statusWarning',
  INVITED: 'statusWarning',
  PLANNED: 'statusWarning',
  OBSERVATION: 'statusWarning',
  LOW_STOCK: 'statusWarning',
  'BAJO STOCK': 'statusWarning',
  SICK: 'statusDanger',
  DEAD: 'statusDanger',
  MISSING: 'statusDanger',
  REJECTED: 'statusDanger',
  EXPIRED: 'statusDanger',
  OVERDUE: 'statusDanger',
  VENCIDO: 'statusDanger',
  CANCELLED: 'statusNeutral',
  PAUSED: 'statusWarning',
  INACTIVE: 'statusNeutral',
  SOLD: 'statusNeutral',
};

export function Status({ children }: { children: ReactNode }) {
  const raw = typeof children === 'string' ? children : String(children ?? '');
  const key = raw.trim().toUpperCase();
  return (
    <span className={`${styles.badge} ${styles[statusTone[key] ?? 'statusNeutral']}`}>
      {statusLabels[key] ?? raw}
    </span>
  );
}
