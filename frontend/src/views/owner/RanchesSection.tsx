import { type ActionField, RoleAction } from './RoleAction';
import { text, num } from '../../utils/owner-format';
import { ranchLocations } from '../../models/ranch-locations.model';
import {
  sanitizeBusinessName,
  validateBusinessName,
  validateRanchSurface,
} from '../../utils/onboarding-validation';
import type { ModuleActionProps } from './module-types';
import styles from './OwnerDashboard.module.css';
import { accountCountry } from '../../models/ranch-account.model';
import { Card } from './DashboardWidgets';
import { Warehouse } from 'lucide-react';

const ranchCountries = [
  { value: 'Bolivia', label: 'Bolivia' },
  { value: 'Argentina', label: 'Argentina' },
  { value: 'México', label: 'México' },
  { value: 'Chile', label: 'Chile' },
];

const ranchProductionTypes = [
  'Cría',
  'Leche',
  'Engorde',
  'Doble propósito',
  'Mixto',
  'Otro',
  'Cría y engorde',
  'Cría pura',
];

function ranchFields(country: string, ranch?: Record<string, unknown>): ActionField[] {
  const department = text(ranch?.department, '');
  const city = text(ranch?.city, '');
  const subdivisions: Record<string, string[]> =
    ranchLocations[country as keyof typeof ranchLocations] ?? {};
  const departments = Object.keys(subdivisions).map((name) => ({ value: name, label: name }));
  if (department && city && !Object.hasOwn(subdivisions, department))
    departments.push({ value: department, label: department });
  const cities = Object.entries(subdivisions).flatMap(([subdivision, locations]) =>
    locations.map((name) => ({ value: name, label: name, when: subdivision })),
  );
  if (
    department &&
    city &&
    !cities.some((option) => option.value === city && option.when === department)
  )
    cities.push({ value: city, label: city, when: department });
  return [
    {
      name: 'name',
      label: 'Nombre del rancho *',
      required: true,
      value: text(ranch?.ranchName, ''),
      maxLength: 100,
      clean: sanitizeBusinessName,
      validate: (value) => validateBusinessName(value, 'El nombre del rancho'),
    },
    {
      name: 'country',
      label: 'País de la cuenta *',
      required: true,
      value: country,
      options: ranchCountries.filter(({ value }) => value === country),
      validate: (value) => (value === country ? '' : 'Selecciona el país de la cuenta.'),
    },
    {
      name: 'department',
      label: 'Departamento, estado o provincia *',
      required: true,
      value: ranch ? department : undefined,
      options: departments,
      placeholder: 'Selecciona un departamento, estado o provincia',
      validate: (value) =>
        departments.some((option) => option.value === value)
          ? ''
          : 'Selecciona un departamento, estado o provincia válido.',
    },
    {
      name: 'city',
      label: 'Ciudad o municipio *',
      required: true,
      value: ranch ? city : undefined,
      dependsOn: 'department',
      options: cities,
      placeholder: 'Selecciona una ciudad o municipio',
      validate: (value, form) =>
        cities.some((option) => option.value === value && option.when === form.get('department'))
          ? ''
          : 'Selecciona una ciudad o municipio del departamento, estado o provincia.',
    },
    {
      name: 'surface',
      label: 'Superficie (hectáreas, opcional)',
      value: text(ranch?.surface, ''),
      inputMode: 'decimal',
      clean: (value) => value.replace(/,/g, '.'),
      toNumber: true,
      validateDraft: (value) => validateRanchSurface(value, true),
      validate: (value) => validateRanchSurface(value),
    },
    {
      name: 'productionType',
      label: 'Tipo de producción *',
      required: true,
      value: ranch ? text(ranch.productionType, '') : undefined,
      options: ranchProductionTypes.map((value) => ({ value, label: value })),
      placeholder: 'Selecciona un tipo de producción',
      validate: (value) =>
        ranchProductionTypes.includes(value) ? '' : 'Selecciona un tipo de producción válido.',
    },
  ];
}

export function Ranchos({ data, onChanged, notify }: Omit<ModuleActionProps, 'canWrite'>) {
  const limits = (
    typeof data.subscription?.limits === 'string'
      ? JSON.parse(data.subscription.limits)
      : (data.subscription?.limits ?? {})
  ) as Record<string, number>;
  const limit = Number(limits.RANCHES ?? 0);
  const atLimit = limit === 0 || (limit > 0 && data.ranches.length >= limit);
  return (
    <>
      <div className={styles.moduleToolbar}>
        <div>
          <strong>
            {data.ranches.length} de {limit < 0 ? 'ranchos ilimitados' : `${limit} ranchos`}
          </strong>
          <span className={styles.muted}>
            {atLimit
              ? 'Alcanzaste el límite de tu plan. Puedes ampliarlo desde Mi suscripción.'
              : 'Puedes registrar otro rancho con tu plan actual.'}
          </span>
        </div>
        <RoleAction
          inline
          title="Registrar rancho"
          path="ranches"
          ranchId={num(data.context?.ranchId)}
          notify={notify}
          onChanged={onChanged}
          disabled={atLimit}
          fields={ranchFields(accountCountry(data))}
        />
      </div>
      <div className={styles.zoneGrid}>
        {data.ranches.map((ranch) => (
          <Card key={text(ranch.ranchId)}>
            <Warehouse className={styles.metricIcon} />
            <h2>{text(ranch.ranchName)}</h2>
            <p>
              {[text(ranch.city, ''), text(ranch.department, ''), text(ranch.country, '')]
                .filter(Boolean)
                .join(', ')}
            </p>
            <span className={styles.muted}>
              {text(ranch.productionType, 'Producción no especificada')}
              {ranch.surface ? ` · ${text(ranch.surface)} ha` : ''}
            </span>
            <RoleAction
              inline
              title="Editar rancho"
              path={`records/ranches/${text(ranch.ranchId)}`}
              method="put"
              ranchId={num(ranch.ranchId)}
              notify={notify}
              onChanged={onChanged}
              fields={ranchFields(accountCountry(data), ranch)}
            />
          </Card>
        ))}
      </div>
    </>
  );
}
