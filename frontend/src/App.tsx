import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { PageSkeleton } from './views/components/PageSkeleton';
import { ServerWakeNotice } from './views/components/ServerWakeNotice';
import { LoginPage } from './views/auth/LoginPage';
import { FirstAccessPage } from './views/auth/FirstAccessPage';
import { RecoveryPage } from './views/auth/RecoveryPage';
import { RegisterPage } from './views/auth/RegisterPage';
import { SecurityPage } from './views/auth/SecurityPage';
import { PaymentSuccessPage } from './views/commerce/PaymentSuccessPage';
import { PlansPage } from './views/commerce/PlansPage';
import { OnboardingPage } from './views/onboarding/OnboardingPage';
import { HomePage } from './views/home/HomePage';
import { homeForRole } from './models/auth.model';
import { persistentSession } from './models/session.model';

// Los paneles pesados (gráficos, PDF, Excel, Stripe) se descargan solo al entrar en su ruta.
const PaymentPage = lazy(() =>
  import('./views/commerce/PaymentPage').then((m) => ({ default: m.PaymentPage })),
);
const TrialPaymentPage = lazy(() =>
  import('./views/commerce/TrialPaymentPage').then((m) => ({ default: m.TrialPaymentPage })),
);
const ChangePlanPaymentPage = lazy(() =>
  import('./views/commerce/ChangePlanPaymentPage').then((m) => ({
    default: m.ChangePlanPaymentPage,
  })),
);
const ExpiredSubscriptionPage = lazy(() =>
  import('./views/commerce/ExpiredSubscriptionPage').then((m) => ({
    default: m.ExpiredSubscriptionPage,
  })),
);
const OwnerDashboardPage = lazy(() =>
  import('./views/owner/OwnerDashboardPage').then((m) => ({ default: m.OwnerDashboardPage })),
);
const PlatformAdminPage = lazy(() =>
  import('./views/admin/PlatformAdminPage').then((m) => ({ default: m.PlatformAdminPage })),
);
const SupportDashboardPage = lazy(() =>
  import('./views/support/SupportDashboardPage').then((m) => ({ default: m.SupportDashboardPage })),
);

function SessionEntry() {
  const token = persistentSession.token();
  const user = persistentSession.user();
  if (!token || !user) return <HomePage />;
  if (user.mustChangePassword || !user.emailVerified)
    return <Navigate to="/primer-acceso" replace />;
  if (user.role === 'RANCH_OWNER' && !user.onboardingCompleted)
    return <Navigate to="/configuracion-inicial" replace />;
  return <Navigate to={homeForRole(user)} replace />;
}

function App() {
  return (
    <>
      <ServerWakeNotice />
      <Suspense fallback={<PageSkeleton label="Cargando…" />}>
        <Routes>
          <Route path="/" element={<SessionEntry />} />
          <Route path="/planes" element={<PlansPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/primer-acceso" element={<FirstAccessPage />} />
          <Route path="/registro" element={<RegisterPage />} />
          <Route path="/pago" element={<PaymentPage />} />
          <Route path="/pago-completado" element={<PaymentSuccessPage />} />
          <Route path="/cambiar-plan" element={<ChangePlanPaymentPage />} />
          <Route path="/suscripcion-vencida" element={<ExpiredSubscriptionPage />} />
          <Route path="/activar-prueba" element={<TrialPaymentPage />} />
          <Route path="/configuracion-inicial" element={<OnboardingPage />} />
          <Route path="/recuperar-contrasena" element={<RecoveryPage />} />
          <Route path="/security" element={<SecurityPage />} />
          <Route path="/propietario/:section?" element={<OwnerDashboardPage />} />
          <Route path="/admin/:section?" element={<PlatformAdminPage />} />
          <Route path="/soporte/:section?" element={<SupportDashboardPage />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
