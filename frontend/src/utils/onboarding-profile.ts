import { validatePersonName, validatePhone } from './register-validation';
import type { FieldErrors } from './onboarding-validation';

const countries = {
  Bolivia: { code: 'BO', prefix: '+591' },
  Argentina: { code: 'AR', prefix: '+54' },
  México: { code: 'MX', prefix: '+52' },
  Chile: { code: 'CL', prefix: '+56' },
} as const;

export function validateOnboardingProfile(data: FormData, country: string): FieldErrors {
  const phone = String(data.get('phone') ?? '')
    .trim()
    .replace(/[\s-]/g, '');
  const rule = countries[country as keyof typeof countries];
  return {
    firstName: validatePersonName(String(data.get('firstName') ?? ''), 'El nombre'),
    lastName: validatePersonName(String(data.get('lastName') ?? ''), 'El apellido'),
    phone: !phone
      ? 'El número de teléfono es obligatorio.'
      : !rule || !phone.startsWith(rule.prefix)
        ? `El teléfono debe usar el código ${rule?.prefix ?? 'de tu país'}.`
        : !/^\+\d+$/.test(phone)
          ? 'Ingresa un teléfono válido.'
          : validatePhone(phone.slice(rule.prefix.length), rule.code),
  };
}
