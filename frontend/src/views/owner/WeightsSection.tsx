import type { ModuleActionProps } from './module-types';
import { useState } from 'react';
import { num, text, date, datetimeLocal } from '../../utils/owner-format';
import { Metrics, Metric, Card, Table } from './DashboardWidgets';
import { Scale, TrendingUp, Search } from 'lucide-react';
import styles from './OwnerDashboard.module.css';
import { RoleAction } from './RoleAction';

export function Pesajes({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const [query, setQuery] = useState('');
  const avg = data.weights.length
    ? data.weights.reduce((s, w) => s + num(w.weight), 0) / data.weights.length
    : 0;
  const normalizedQuery = query.trim().toLocaleLowerCase('es');
  const visibleWeights = data.weights.filter((weight) =>
    `${text(weight.code)} ${text(weight.earTag)}`.toLocaleLowerCase('es').includes(normalizedQuery),
  );
  return (
    <>
      <Metrics>
        <Metric label="PESAJES" value={String(data.weights.length)} Icon={Scale} />
        <Metric label="PESO PROMEDIO" value={`${avg.toFixed(1)} kg`} Icon={TrendingUp} />
      </Metrics>
      <Card className={styles.tableCard}>
        <h2>Historial de pesajes</h2>
        <div className={styles.search}>
          <Search size={18} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar vaca por código o caravana"
            aria-label="Buscar pesajes por código o caravana"
          />
        </div>
        <Table
          headers={[
            'CÓDIGO',
            'FECHA',
            'PESO',
            'MÉTODO',
            'RESPONSABLE',
            ...(canWrite ? ['ACCIÓN'] : []),
          ]}
          rows={visibleWeights.map((w) => [
            text(w.code),
            date(w.weighingDate),
            `${text(w.weight)} kg`,
            text(w.method),
            text(w.responsible),
            ...(canWrite
              ? [
                  <RoleAction
                    inline
                    title="Editar pesaje"
                    path={`weights/${text(w.id)}`}
                    method="put"
                    ranchId={num(data.context?.ranchId)}
                    notify={notify}
                    onChanged={onChanged}
                    fields={[
                      {
                        name: 'weight',
                        label: 'Peso (kg)',
                        type: 'number',
                        step: '0.01',
                        min: '10',
                        max: '2000',
                        required: true,
                        value: text(w.weight),
                      },
                      {
                        name: 'date',
                        label: 'Fecha y hora',
                        type: 'datetime-local',
                        required: true,
                        value: datetimeLocal(new Date()),
                      },
                      {
                        name: 'method',
                        label: 'Método de pesaje',
                        value: text(w.method, ''),
                        options: [
                          { value: 'Báscula ganadera', label: 'Báscula ganadera' },
                          { value: 'Cinta bovinométrica', label: 'Cinta bovinométrica' },
                          { value: 'Estimación visual', label: 'Estimación visual' },
                          { value: 'Otro', label: 'Otro' },
                        ],
                      },
                    ]}
                  />,
                ]
              : []),
          ])}
        />
      </Card>
    </>
  );
}
