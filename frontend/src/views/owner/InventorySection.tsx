import type { ModuleActionProps } from './module-types';
import { num, text, translatedText, money } from '../../utils/owner-format';
import { persistentSession } from '../../models/session.model';
import { dailyConsumptionByItem, quantity } from '../../models/feeding-plan.model';
import { RoleAction } from './RoleAction';
import { Metrics, Metric, Card, Table, Status } from './DashboardWidgets';
import { Package, AlertTriangle } from 'lucide-react';
import styles from './OwnerDashboard.module.css';

const inventoryCategories = [{ value: 'FOOD', label: 'Alimento' }];

const inventoryUnits = [
  ['kg', 'Kilogramo (kg)'],
  ['g', 'Gramo (g)'],
  ['mg', 'Miligramo (mg)'],
  ['t', 'Tonelada (t)'],
  ['L', 'Litro (L)'],
  ['mL', 'Mililitro (mL)'],
  ['m', 'Metro (m)'],
  ['cm', 'Centímetro (cm)'],
  ['m²', 'Metro cuadrado (m²)'],
  ['m³', 'Metro cúbico (m³)'],
  ['unidad', 'Unidad'],
  ['dosis', 'Dosis'],
  ['tableta', 'Tableta'],
  ['cápsula', 'Cápsula'],
  ['ampolla', 'Ampolla'],
  ['vial', 'Vial'],
  ['frasco', 'Frasco'],
  ['bolsa', 'Bolsa'],
  ['saco', 'Saco'],
  ['paquete', 'Paquete'],
  ['caja', 'Caja'],
  ['rollo', 'Rollo'],
  ['par', 'Par'],
  ['gal', 'Galón (gal)'],
].map(([value, label]) => ({ value, label }));

// Conserva unidades antiguas escritas a mano que no estén en la lista.
const unitOptions = (current: string) =>
  !current || inventoryUnits.some((unit) => unit.value === current)
    ? inventoryUnits
    : [...inventoryUnits, { value: current, label: current }];

export function Inventario({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const low = data.inventory.filter((i) => num(i.quantity) < num(i.minimumStock)).length;
  const currentUserId = persistentSession.user()?.id;
  const consumption = dailyConsumptionByItem(data);
  return (
    <>
      {canWrite && (
        <RoleAction
          title="Agregar producto"
          path="inventory"
          ranchId={num(data.context?.ranchId)}
          notify={notify}
          onChanged={onChanged}
          fields={[
            { name: 'code', label: 'Código', required: true },
            { name: 'name', label: 'Producto', required: true },
            {
              name: 'category',
              label: 'Categoría',
              required: true,
              options: inventoryCategories,
            },
            {
              name: 'unit',
              label: 'Unidad',
              required: true,
              options: inventoryUnits,
            },
            { name: 'quantity', label: 'Cantidad', type: 'number', required: true },
            { name: 'minimumStock', label: 'Stock mínimo', type: 'number' },
            { name: 'totalPrice', label: 'Precio total de la compra', type: 'number' },
          ]}
        />
      )}
      <Metrics>
        <Metric label="PRODUCTOS" value={String(data.inventory.length)} Icon={Package} />
        <Metric label="BAJO STOCK" value={String(low)} Icon={AlertTriangle} />
      </Metrics>
      <Card className={styles.tableCard}>
        <Table
          headers={[
            'CÓDIGO',
            'PRODUCTO',
            'CATEGORÍA',
            'CANTIDAD',
            'CONSUMO/DÍA',
            'MÍNIMO',
            'COSTO',
            'ESTADO',
            ...(canWrite ? ['ACCIÓN'] : []),
          ]}
          rows={data.inventory.map((i) => {
            const isLow = num(i.quantity) < num(i.minimumStock);
            return [
              text(i.code),
              text(i.name),
              translatedText(i.category),
              `${text(i.quantity)} ${text(i.unit, '')}`,
              consumption.get(num(i.id)) ? (
                <>
                  {quantity(consumption.get(num(i.id)) ?? 0, text(i.unit, ''))}
                  <span className={styles.cellSecondary}>
                    Alcanza {Math.floor(num(i.quantity) / (consumption.get(num(i.id)) ?? 1))} día(s)
                  </span>
                </>
              ) : (
                '—'
              ),
              text(i.minimumStock),
              money(i.unitCost),
              <Status>{isLow ? 'Bajo stock' : 'Disponible'}</Status>,
              ...(canWrite && num(i.createdBy) === currentUserId
                ? [
                    <RoleAction
                      inline
                      title="Editar producto"
                      path={`records/inventory/${text(i.id)}`}
                      method="put"
                      ranchId={num(data.context?.ranchId)}
                      notify={notify}
                      onChanged={onChanged}
                      fields={[
                        { name: 'code', label: 'Código', required: true, value: text(i.code) },
                        { name: 'name', label: 'Producto', required: true, value: text(i.name) },
                        {
                          name: 'category',
                          label: 'Categoría',
                          required: true,
                          value: 'FOOD',
                          options: inventoryCategories,
                        },
                        {
                          name: 'unit',
                          label: 'Unidad',
                          required: true,
                          value: text(i.unit, 'kg'),
                          options: unitOptions(text(i.unit, '')),
                        },
                        {
                          name: 'quantity',
                          label: 'Cantidad actual',
                          type: 'number',
                          required: true,
                          value: String(num(i.quantity)),
                        },
                        {
                          name: 'minimumStock',
                          label: 'Stock mínimo',
                          type: 'number',
                          value: String(num(i.minimumStock)),
                        },
                        {
                          name: 'unitCost',
                          label: 'Costo unitario',
                          type: 'number',
                          value: String(num(i.unitCost)),
                        },
                        {
                          name: 'description',
                          label: 'Descripción',
                          value: text(i.description, ''),
                        },
                      ]}
                    />,
                  ]
                : canWrite
                  ? ['—']
                  : []),
            ];
          })}
        />
      </Card>
    </>
  );
}
