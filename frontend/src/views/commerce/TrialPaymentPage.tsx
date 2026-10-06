import { Navigate } from 'react-router-dom';
import { persistentSession } from '../../models/session.model';
/** Mantiene compatibles los enlaces del flujo anterior de prueba gratuita. */
export function TrialPaymentPage() {
  return (
    <Navigate to={persistentSession.token() ? '/propietario/suscripcion' : '/planes'} replace />
  );
}
