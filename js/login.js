/**
 * Sistema de Registro de Ganado - Lógica del Login
 * Manejo accesible y ligero de validaciones y estados visuales.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Referencias a elementos del DOM
  const loginForm = document.getElementById('login-form');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const rememberMeCheckbox = document.getElementById('remember-me');
  const togglePasswordBtn = document.getElementById('toggle-password');
  const btnSubmit = document.getElementById('btn-submit');
  const btnSubmitText = btnSubmit.querySelector('.btn-text');

  // Grupos y Contenedores de Error
  const groupEmail = document.getElementById('group-email');
  const groupPassword = document.getElementById('group-password');
  const emailErrorMsg = document.getElementById('email-error');
  const passwordErrorMsg = document.getElementById('password-error');

  // Alertas
  const credentialsAlert = document.getElementById('credentials-alert');
  const credentialsAlertText = document.getElementById('credentials-alert-text');
  const successAlert = document.getElementById('success-alert');

  // Ayuda y Modales
  const btnHelp = document.getElementById('btn-help');
  const helpPopover = document.getElementById('help-popover');
  const btnCloseHelp = document.getElementById('btn-close-help');
  const btnForgotPassword = document.getElementById('btn-forgot-password');
  const actionModal = document.getElementById('action-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalClose = document.getElementById('modal-close');
  const modalActionBtn = document.getElementById('modal-action-btn');

  // Expresión regular para validación básica de correo
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /* ==========================================================================
     1. MOSTRAR / OCULTAR CONTRASEÑA
     ========================================================================== */
  if (togglePasswordBtn) {
    togglePasswordBtn.addEventListener('click', () => {
      const isPassword = passwordInput.getAttribute('type') === 'password';
      if (isPassword) {
        passwordInput.setAttribute('type', 'text');
        togglePasswordBtn.classList.add('is-showing');
        togglePasswordBtn.setAttribute('aria-label', 'Ocultar contraseña');
        togglePasswordBtn.setAttribute('title', 'Ocultar contraseña');
      } else {
        passwordInput.setAttribute('type', 'password');
        togglePasswordBtn.classList.remove('is-showing');
        togglePasswordBtn.setAttribute('aria-label', 'Mostrar contraseña');
        togglePasswordBtn.setAttribute('title', 'Mostrar contraseña');
      }
    });
  }

  /* ==========================================================================
     2. GESTIÓN DE ERRORES EN CAMPOS
     ========================================================================== */
  const setEmailError = (message) => {
    groupEmail.classList.add('has-error');
    emailErrorMsg.textContent = message;
    emailInput.setAttribute('aria-invalid', 'true');
  };

  const clearEmailError = () => {
    groupEmail.classList.remove('has-error');
    emailErrorMsg.textContent = '';
    emailInput.removeAttribute('aria-invalid');
  };

  const setPasswordError = (message) => {
    groupPassword.classList.add('has-error');
    passwordErrorMsg.textContent = message;
    passwordInput.setAttribute('aria-invalid', 'true');
  };

  const clearPasswordError = () => {
    groupPassword.classList.remove('has-error');
    passwordErrorMsg.textContent = '';
    passwordInput.removeAttribute('aria-invalid');
  };

  const hideAlerts = () => {
    if (credentialsAlert) credentialsAlert.hidden = true;
    if (successAlert) successAlert.hidden = true;
  };

  // Limpiar errores individuales al escribir
  emailInput.addEventListener('input', () => {
    if (groupEmail.classList.contains('has-error')) {
      clearEmailError();
    }
    hideAlerts();
  });

  passwordInput.addEventListener('input', () => {
    if (groupPassword.classList.contains('has-error')) {
      clearPasswordError();
    }
    hideAlerts();
  });

  /* ==========================================================================
     3. CONTROL DEL ESTADO "CARGANDO" (LOADING)
     ========================================================================== */
  const setLoadingState = (isLoading) => {
    if (isLoading) {
      btnSubmit.classList.add('is-loading');
      btnSubmit.disabled = true;
      btnSubmitText.textContent = 'Iniciando sesión...';
      emailInput.disabled = true;
      passwordInput.disabled = true;
      if (rememberMeCheckbox) rememberMeCheckbox.disabled = true;
      if (togglePasswordBtn) togglePasswordBtn.disabled = true;
    } else {
      btnSubmit.classList.remove('is-loading');
      btnSubmit.disabled = false;
      btnSubmitText.textContent = 'Iniciar sesión';
      emailInput.disabled = false;
      passwordInput.disabled = false;
      if (rememberMeCheckbox) rememberMeCheckbox.disabled = false;
      if (togglePasswordBtn) togglePasswordBtn.disabled = false;
    }
  };

  /* ==========================================================================
     4. ENVÍO Y VALIDACIÓN DEL FORMULARIO
     ========================================================================== */
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    hideAlerts();

    const emailValue = emailInput.value.trim();
    const passwordValue = passwordInput.value;
    let hasValidationErrors = false;

    // Validación 1: Correo electrónico
    if (!emailValue) {
      setEmailError('El correo electrónico es requerido.');
      hasValidationErrors = true;
    } else if (!emailRegex.test(emailValue)) {
      setEmailError('Ingrese un correo electrónico válido.');
      hasValidationErrors = true;
    } else {
      clearEmailError();
    }

    // Validación 2: Contraseña
    if (!passwordValue) {
      setPasswordError('La contraseña es requerida.');
      hasValidationErrors = true;
    } else {
      clearPasswordError();
    }

    // Si hay campos vacíos o inválidos, detener y enfocar primer campo
    if (hasValidationErrors) {
      if (!emailValue || !emailRegex.test(emailValue)) {
        emailInput.focus();
      } else {
        passwordInput.focus();
      }
      return;
    }

    // ESTADO 4: CARGANDO / INICIANDO SESIÓN
    setLoadingState(true);

    // Simulación de autenticación (1.2 segundos)
    setTimeout(() => {
      setLoadingState(false);

      // Credenciales de prueba válidas:
      // admin@ganado.com / ganado123 o demo@rancho.bo / 123456
      const isValidAdmin = emailValue.toLowerCase() === 'admin@ganado.com' && passwordValue === 'ganado123';
      const isValidDemo = emailValue.toLowerCase() === 'demo@rancho.bo' && passwordValue === '123456';

      if (isValidAdmin || isValidDemo) {
        // Éxito en la simulación
        successAlert.hidden = false;
        loginForm.reset();
      } else {
        // ESTADO 3: ERROR DE CREDENCIALES
        credentialsAlertText.textContent = 'El correo electrónico o la contraseña son incorrectos.';
        credentialsAlert.hidden = false;
        passwordInput.value = '';
        passwordInput.focus();
      }
    }, 1200);
  });

  /* ==========================================================================
     5. BOTÓN DE AYUDA DISCRETO (?)
     ========================================================================== */
  if (btnHelp && helpPopover && btnCloseHelp) {
    btnHelp.addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = helpPopover.hidden;
      helpPopover.hidden = !isHidden;
    });

    btnCloseHelp.addEventListener('click', () => {
      helpPopover.hidden = true;
    });

    // Cerrar al hacer clic fuera
    document.addEventListener('click', (e) => {
      if (!helpPopover.contains(e.target) && e.target !== btnHelp) {
        helpPopover.hidden = true;
      }
    });
  }

  /* ==========================================================================
     6. MODAL PARA OLVIDÓ CONTRASEÑA Y CREAR CUENTA (SIMULACIÓN VISUAL)
     ========================================================================== */
  const openModal = (title, content) => {
    modalTitle.textContent = title;
    modalBody.innerHTML = content;
    actionModal.hidden = false;
  };

  const closeModal = () => {
    actionModal.hidden = true;
  };

  if (btnForgotPassword) {
    btnForgotPassword.addEventListener('click', (e) => {
      e.preventDefault();
      openModal(
        'Recuperación de Contraseña',
        '<p>Para restablecer su acceso al sistema, ingrese su correo institucional y le enviaremos un enlace seguro de recuperación.</p><br><p>Si requiere asistencia inmediata en el campo, comuníquese con el administrador del rancho.</p>'
      );
    });
  }

  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalActionBtn) modalActionBtn.addEventListener('click', closeModal);
  if (actionModal) {
    actionModal.addEventListener('click', (e) => {
      if (e.target === actionModal) closeModal();
    });
  }

  // Cerrar modal con tecla Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (actionModal && !actionModal.hidden) closeModal();
      if (helpPopover && !helpPopover.hidden) helpPopover.hidden = true;
    }
  });
});
