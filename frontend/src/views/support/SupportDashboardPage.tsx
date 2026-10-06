import { useState } from 'react';
import { Headphones, LogOut, UserRound } from 'lucide-react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { FeedbackToast, type FeedbackNotice } from '../../components/FeedbackToast';
import { ProfileSettings } from '../../components/ProfileSettings';
import { SupportCenter } from '../../components/SupportCenter';
import { ThemeToggle } from '../../components/ThemeToggle';
import { persistentSession } from '../../models/session.model';
import styles from './SupportDashboardPage.module.css';
import logoMark from '../../assets/brand/logo-mark.png';

export function SupportDashboardPage() {
  const { section = 'casos' } = useParams(),
    navigate = useNavigate(),
    [user, setUser] = useState(() => persistentSession.user()),
    [toast, setToast] = useState<FeedbackNotice | null>(null);
  if (!user || !persistentSession.token()) return <Navigate to="/login" replace />;
  if (user.role !== 'SUPPORT')
    return (
      <Navigate
        to={user.role === 'PLATFORM_ADMIN' ? '/admin/dashboard' : '/propietario/dashboard'}
        replace
      />
    );
  const active = section === 'perfil' ? 'perfil' : 'casos';
  return (
    <div className={styles.shell}>
      {toast && <FeedbackToast notice={toast} onClose={() => setToast(null)} />}
      <aside>
        <div className={styles.brand}>
          <img src={logoMark} alt="" width={36} height={36} />
          GanadoIA
        </div>
        <nav>
          <button
            className={active === 'casos' ? styles.active : ''}
            onClick={() => navigate('/soporte/casos')}
          >
            <Headphones />
            Bandeja de casos
          </button>
          <button
            className={active === 'perfil' ? styles.active : ''}
            onClick={() => navigate('/soporte/perfil')}
          >
            <UserRound />
            Mi perfil
          </button>
        </nav>
        <div className={styles.profile}>
          <b>
            {user.profileImageData ? (
              <img src={user.profileImageData} alt="Foto de perfil" />
            ) : (
              user.firstName[0]
            )}
          </b>
          <span>
            <strong>
              {user.firstName} {user.lastName}
            </strong>
            <small>Agente de soporte</small>
          </span>
        </div>
      </aside>
      <div className={styles.workspace}>
        <header>
          <strong>Centro de Soporte</strong>
          <div>
            <ThemeToggle />
            <button
              onClick={() => {
                persistentSession.clear();
                navigate('/login');
              }}
            >
              <LogOut />
              Salir
            </button>
          </div>
        </header>
        <main>
          <div className={styles.heading}>
            <h1>{active === 'casos' ? 'Casos de soporte' : 'Configuración del perfil'}</h1>
            <p>
              {active === 'casos'
                ? 'Acepta solicitudes y acompaña al cliente hasta resolverlas.'
                : 'Administra tus datos y contraseña.'}
            </p>
          </div>
          {active === 'casos' ? (
            <SupportCenter agent notify={setToast} />
          ) : (
            <ProfileSettings user={user} notify={setToast} onUpdated={setUser} />
          )}
        </main>
      </div>
    </div>
  );
}
