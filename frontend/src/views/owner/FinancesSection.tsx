import type { ModuleActionProps } from './module-types';
import { persistentSession } from '../../models/session.model';
import { num, text, money, date, translatedText, datetimeLocal } from '../../utils/owner-format';
import { RoleAction } from './RoleAction';
import { localCurrency } from '../../models/ranch-account.model';
import { Metrics, Metric, Card, Table } from './DashboardWidgets';
import { TrendingUp, DollarSign, Activity } from 'lucide-react';
import styles from './OwnerDashboard.module.css';

export function Finanzas({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const currentUserId = persistentSession.user()?.id;
  const income = data.finances
      .filter((f) => f.type === 'INCOME')
      .reduce((s, f) => s + num(f.amount), 0),
    expense = data.finances
      .filter((f) => f.type === 'EXPENSE')
      .reduce((s, f) => s + num(f.amount), 0),
    standardCategories = [
      ...[
        'Venta de ganado',
        'Venta de leche',
        'Venta de productos',
        'Servicios prestados',
        'Subsidios y apoyos',
        'Reembolsos',
        'Otros ingresos',
      ].map((label) => ({ value: label, label, when: 'INCOME' })),
      ...[
        'Alimentación',
        'Veterinaria y medicamentos',
        'Nómina',
        'Transporte',
        'Mantenimiento',
        'Infraestructura',
        'Servicios',
        'Compra de ganado',
        'Seguros',
        'Impuestos',
        'Equipamiento',
        'Otros gastos',
      ].map((label) => ({ value: label, label, when: 'EXPENSE' })),
    ],
    existingCategories = data.financialCategories.map((category) => ({
      value: text(category.name),
      label: text(category.name),
      when: text(category.type),
    })),
    categoryOptions = [...existingCategories, ...standardCategories]
      .filter(
        (option, index, all) =>
          all.findIndex(
            (item) =>
              item.value.toLocaleLowerCase() === option.value.toLocaleLowerCase() &&
              item.when === option.when,
          ) === index,
      )
      .concat([
        { value: '__OTHER__', label: 'Otros (escribir nueva categoría)', when: 'INCOME' },
        { value: '__OTHER__', label: 'Otros (escribir nueva categoría)', when: 'EXPENSE' },
      ]);
  return (
    <>
      {canWrite && (
        <RoleAction
          title="Registrar movimiento"
          path="finances"
          ranchId={num(data.context?.ranchId)}
          notify={notify}
          onChanged={onChanged}
          fields={[
            {
              name: 'type',
              label: 'Tipo',
              required: true,
              options: [
                { value: 'INCOME', label: 'Ingreso' },
                { value: 'EXPENSE', label: 'Gasto' },
              ],
            },
            {
              name: 'category',
              label: 'Categoría',
              required: true,
              dependsOn: 'type',
              options: categoryOptions,
            },
            {
              name: 'categoryCustom',
              label: 'Nueva categoría',
              required: true,
              showWhen: { field: 'category', value: '__OTHER__' },
            },
            { name: 'amount', label: 'Monto', type: 'number', required: true },
            {
              name: 'currency',
              label: 'Moneda (local de tu cuenta)',
              required: true,
              value: localCurrency(data),
              options: [{ value: localCurrency(data), label: localCurrency(data) }],
            },
            { name: 'date', label: 'Fecha y hora', type: 'datetime-local', required: true },
            { name: 'description', label: 'Descripción' },
          ]}
        />
      )}
      <Metrics>
        <Metric label="INGRESOS" value={money(income)} Icon={TrendingUp} />
        <Metric label="GASTOS" value={money(expense)} Icon={DollarSign} />
        <Metric label="RESULTADO NETO" value={money(income - expense)} Icon={Activity} />
      </Metrics>
      <Card className={styles.tableCard}>
        <Table
          headers={[
            'FECHA',
            'CATEGORÍA',
            'TIPO',
            'DESCRIPCIÓN',
            'MONTO',
            ...(canWrite ? ['ACCIÓN'] : []),
          ]}
          rows={data.finances.map((f) => [
            date(f.transactionDate),
            translatedText(f.category),
            translatedText(f.type),
            text(f.description),
            money(f.amount, text(f.currency, 'BOB')),
            ...(canWrite && num(f.createdBy) === currentUserId
              ? [
                  <RoleAction
                    inline
                    title="Editar movimiento"
                    path={`records/finances/${text(f.id)}`}
                    method="put"
                    ranchId={num(data.context?.ranchId)}
                    notify={notify}
                    onChanged={onChanged}
                    fields={[
                      {
                        name: 'type',
                        label: 'Tipo',
                        required: true,
                        value: text(f.type),
                        options: [
                          { value: 'INCOME', label: 'Ingreso' },
                          { value: 'EXPENSE', label: 'Gasto' },
                        ],
                      },
                      {
                        name: 'category',
                        label: 'Categoría',
                        required: true,
                        value: text(f.category),
                      },
                      {
                        name: 'amount',
                        label: 'Monto',
                        type: 'number',
                        required: true,
                        value: text(f.amount),
                      },
                      {
                        name: 'currency',
                        label: 'Moneda (local de tu cuenta)',
                        required: true,
                        value: localCurrency(data),
                        options: [{ value: localCurrency(data), label: localCurrency(data) }],
                      },
                      {
                        name: 'date',
                        label: 'Fecha y hora',
                        type: 'datetime-local',
                        required: true,
                        value: datetimeLocal(f.transactionDate),
                      },
                      { name: 'description', label: 'Descripción', value: text(f.description, '') },
                    ]}
                  />,
                ]
              : canWrite
                ? ['—']
                : []),
          ])}
        />
      </Card>
    </>
  );
}
