/**
 * GanadoIA - Lógica del Dashboard & Control de Sesión (E1 T2 & E1 T3)
 * Protección de rutas, visualización por rol del usuario y cierre seguro de sesión.
 */

document.addEventListener('DOMContentLoaded', () => {
  /* ==========================================================================
     1. VERIFICACIÓN Y PROTECCIÓN DE RUTA (AUTH GUARD)
     ========================================================================== */
  let currentSession = null;
  try {
    const authUser = sessionStorage.getItem('authUser');
    const accessToken = sessionStorage.getItem('accessToken');
    const legacySession = localStorage.getItem('auth_session') || sessionStorage.getItem('auth_session');
    if (authUser && accessToken) {
      const user = JSON.parse(authUser);
      currentSession = {
        ...user,
        fullname: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
        firstname: user.firstName,
        role: user.role || 'Ganadero Productor'
      };
    } else if (legacySession) {
      currentSession = JSON.parse(legacySession);
    }
  } catch (err) {
    console.warn('Error leyendo la sesión:', err);
  }

  // Si no hay sesión válida, redirigir inmediatamente a la pantalla de login
  if (!currentSession || !currentSession.email) {
    window.location.replace('/login');
    return;
  }

  /* ==========================================================================
     2. RENDERIZADO DE DATOS DEL USUARIO Y ADAPTACIÓN POR ROL (E1 T2)
     ========================================================================== */
  const userDisplayName = document.getElementById('user-display-name');
  const userDisplayRole = document.getElementById('user-display-role');
  const userAvatarInitials = document.getElementById('user-avatar-initials');
  const dropdownUserName = document.getElementById('dropdown-user-name');
  const dropdownUserEmail = document.getElementById('dropdown-user-email');
  const trialDaysLeft = document.getElementById('trial-days-left');
  const welcomeTitle = document.getElementById('welcome-title');
  const welcomeSubtitle = document.getElementById('welcome-subtitle');
  const currentRoleName = document.getElementById('current-role-name');
  const roleDescription = document.getElementById('role-description');

  const fullName = currentSession.fullname || currentSession.firstname || 'Usuario Ganadero';
  const role = currentSession.role || 'Administrador / Dueño de Rancho';
  const email = currentSession.email || '';

  // Iniciales para el avatar
  const initials = fullName
    .split(' ')
    .filter(Boolean)
    .map(n => n[0].toUpperCase())
    .slice(0, 2)
    .join('') || 'U';

  if (userDisplayName) userDisplayName.textContent = fullName;
  if (userDisplayRole) userDisplayRole.textContent = role;
  if (userAvatarInitials) userAvatarInitials.textContent = initials;
  if (dropdownUserName) dropdownUserName.textContent = fullName;
  if (dropdownUserEmail) dropdownUserEmail.textContent = email;

  // Cálculo de días restantes de prueba
  if (trialDaysLeft && currentSession.trialExpiresAt) {
    const msRemaining = new Date(currentSession.trialExpiresAt).getTime() - Date.now();
    const daysRemaining = Math.max(1, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)));
    trialDaysLeft.textContent = `Prueba Activa: ${daysRemaining} días`;
  }

  // Personalización del Banner según Rol
  if (welcomeTitle) {
    welcomeTitle.textContent = `¡Bienvenido(a), ${currentSession.firstname || fullName}!`;
  }

  if (currentRoleName) {
    currentRoleName.textContent = role;
  }

  // Descripciones y permisos específicos por Rol
  const roleDescriptions = {
    'Administrador / Dueño de Rancho': 'Acceso total habilitado: Control de inventario bovino, gestión de personal, reportes financieros y configuración de potreros.',
    'Médico Veterinario': 'Módulo Sanitario prioritario: Registro de tratamientos, planes de vacunación, certificados de sanidad, diagnóstico y recetas.',
    'Capataz / Operador de Campo': 'Módulo de Campo habilitado: Registro rápido de pesajes, traslados de lote, nacimientos/partos y control de aretes.',
    'Ganadero Productor': 'Control Zootécnico activo: Trazabilidad genealógica, control de pesajes, producción lechera/cárnica y altas/bajas del hato.'
  };

  if (roleDescription) {
    roleDescription.textContent = roleDescriptions[role] || 'Acceso estándar a las herramientas de registro zootécnico y gestión ganadera.';
  }

  /* ==========================================================================
     3. CONTROL DEL MENÚ DROPDOWN DE USUARIO
     ========================================================================== */
  const btnUserMenu = document.getElementById('btn-user-menu');
  const userDropdownMenu = document.getElementById('user-dropdown-menu');

  if (btnUserMenu && userDropdownMenu) {
    btnUserMenu.addEventListener('click', (e) => {
      e.stopPropagation();
      const isExpanded = btnUserMenu.getAttribute('aria-expanded') === 'true';
      btnUserMenu.setAttribute('aria-expanded', String(!isExpanded));
      userDropdownMenu.hidden = isExpanded;
    });

    document.addEventListener('click', (e) => {
      if (!userDropdownMenu.hidden && !userDropdownMenu.contains(e.target) && !btnUserMenu.contains(e.target)) {
        userDropdownMenu.hidden = true;
        btnUserMenu.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !userDropdownMenu.hidden) {
        userDropdownMenu.hidden = true;
        btnUserMenu.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ==========================================================================
     4. FLUJO DE CIERRE DE SESIÓN (LOGOUT - E1 T3)
     ========================================================================== */
  const btnQuickLogout = document.getElementById('btn-quick-logout');
  const btnDropdownLogout = document.getElementById('btn-dropdown-logout');
  const btnSidebarLogout = document.getElementById('btn-sidebar-logout');
  const logoutModal = document.getElementById('logout-modal');
  const btnCancelLogout = document.getElementById('btn-cancel-logout');
  const btnConfirmLogout = document.getElementById('btn-confirm-logout');

  const openLogoutModal = (e) => {
    if (e) e.preventDefault();
    if (logoutModal) logoutModal.hidden = false;
    if (userDropdownMenu) userDropdownMenu.hidden = true;
  };

  const closeLogoutModal = () => {
    if (logoutModal) logoutModal.hidden = true;
  };

  // Asignar listeners a los 3 puntos de logout (Header, Dropdown, Sidebar)
  if (btnQuickLogout) btnQuickLogout.addEventListener('click', openLogoutModal);
  if (btnDropdownLogout) btnDropdownLogout.addEventListener('click', openLogoutModal);
  if (btnSidebarLogout) btnSidebarLogout.addEventListener('click', openLogoutModal);
  if (btnCancelLogout) btnCancelLogout.addEventListener('click', closeLogoutModal);

  if (logoutModal) {
    logoutModal.addEventListener('click', (e) => {
      if (e.target === logoutModal) closeLogoutModal();
    });
  }

  // Ejecución del Cierre de Sesión Seguro
  const executeLogout = () => {
    // 1. Limpiar información de sesión
    localStorage.removeItem('auth_session');
    sessionStorage.removeItem('auth_session');
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('authUser');

    // 2. Establecer bandera flash para mostrar aviso en login
    localStorage.setItem('session_just_closed', 'true');

    // 3. Redirigir a login con parámetro de confirmación
    window.location.replace('/login');
  };

  if (btnConfirmLogout) {
    btnConfirmLogout.addEventListener('click', executeLogout);
  }
});
