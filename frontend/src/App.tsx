import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from './views/auth/LoginPage';
import { FirstAccessPage } from './views/auth/FirstAccessPage';
import { RecoveryPage } from './views/auth/RecoveryPage';
import { RegisterPage } from './views/auth/RegisterPage';
import { SecurityPage } from './views/auth/SecurityPage';
import { PaymentPage } from './views/commerce/PaymentPage';
import { TrialPaymentPage } from './views/commerce/TrialPaymentPage';
import { PaymentSuccessPage } from './views/commerce/PaymentSuccessPage';
import { ChangePlanPaymentPage } from './views/commerce/ChangePlanPaymentPage';
import { ExpiredSubscriptionPage } from './views/commerce/ExpiredSubscriptionPage';
import { PlansPage } from './views/commerce/PlansPage';
import { OnboardingPage } from './views/onboarding/OnboardingPage';
import { OwnerDashboardPage } from './views/owner/OwnerDashboardPage';
import { PlatformAdminPage } from './views/admin/PlatformAdminPage';
import { SupportDashboardPage } from './views/support/SupportDashboardPage';
import { HomePage } from './views/home/HomePage';
import { homeForRole } from './models/auth.model';
import { persistentSession } from './models/session.model';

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
  );
}

export default App;
