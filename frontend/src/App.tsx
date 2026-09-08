import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from './pages/auth/LoginPage';
import { FirstAccessPage } from './pages/auth/FirstAccessPage';
import { RecoveryPage } from './pages/auth/RecoveryPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { SecurityPage } from './pages/auth/SecurityPage';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/primer-acceso" element={<FirstAccessPage />} />
      <Route path="/registro" element={<RegisterPage />} />
      <Route path="/recuperar-contrasena" element={<RecoveryPage />} />
      <Route path="/security" element={<SecurityPage />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default App;
