/**
 * Sistema de Registro de Ganado - Lógica de Registro de Usuario
 * Validaciones en tiempo real, máquina de estados y feedback visual.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Referencias al Formulario y Campos
  const registerForm = document.getElementById('register-form');
  const fullnameInput = document.getElementById('fullname');
  const emailInput = document.getElementById('email');
  const phoneInput = document.getElementById('phone');
  const passwordInput = document.getElementById('password');
  const confirmPasswordInput = document.getElementById('confirm-password');
  const termsCheckbox = document.getElementById('terms');

  // Botones de Alternancia de Contraseña
  const togglePasswordBtn = document.getElementById('toggle-password');
  const toggleConfirmPasswordBtn = document.getElementById('toggle-confirm-password');

  // Botón de Envío
  const btnSubmit = document.getElementById('btn-submit');
  const btnSubmitText = btnSubmit.querySelector('.btn-text');

  // Grupos y Mensajes de Error
  const groupFullname = document.getElementById('group-fullname');
  const groupEmail = document.getElementById('group-email');
  const groupPhone = document.getElementById('group-phone');
  const groupPassword = document.getElementById('group-password');
  const groupConfirmPassword = document.getElementById('group-confirm-password');
  const groupTerms = document.getElementById('group-terms');

  const fullnameErrorMsg = document.getElementById('fullname-error');
  const emailErrorMsg = document.getElementById('email-error');
  const phoneErrorMsg = document.getElementById('phone-error');
  const passwordErrorMsg = document.getElementById('password-error');
  const confirmPasswordErrorMsg = document.getElementById('confirm-password-error');
  const termsErrorMsg = document.getElementById('terms-error');

  // Banners de Alerta
  const registerAlertError = document.getElementById('register-alert-error');
  const registerAlertErrorText = document.getElementById('register-alert-error-text');
  const registerAlertSuccess = document.getElementById('register-alert-success');

  // Ayuda y Modales
  const btnHelp = document.getElementById('btn-help');
  const helpPopover = document.getElementById('help-popover');
  const btnCloseHelp = document.getElementById('btn-close-help');
  const linkTerms = document.getElementById('link-terms');
  const linkPrivacy = document.getElementById('link-privacy');
  const actionModal = document.getElementById('action-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalClose = document.getElementById('modal-close');
  const modalActionBtn = document.getElementById('modal-action-btn');

  // Expresión regular para validación de correo
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /* ==========================================================================
     1. MOSTRAR / OCULTAR CONTRASEÑAS (Password & Confirm Password)
     ========================================================================== */
  const setupPasswordToggle = (toggleBtn, targetInput) => {
    if (!toggleBtn || !targetInput) return;

    toggleBtn.addEventListener('click', () => {
      const isPassword = targetInput.getAttribute('type') === 'password';
      if (isPassword) {
        targetInput.setAttribute('type', 'text');
        toggleBtn.classList.add('is-showing');
        toggleBtn.setAttribute('aria-label', 'Ocultar contraseña');
        toggleBtn.setAttribute('title', 'Ocultar contraseña');
      } else {
        targetInput.setAttribute('type', 'password');
        toggleBtn.classList.remove('is-showing');
        toggleBtn.setAttribute('aria-label', 'Mostrar contraseña');
        toggleBtn.setAttribute('title', 'Mostrar contraseña');
      }
    });
  };

  setupPasswordToggle(togglePasswordBtn, passwordInput);
  setupPasswordToggle(toggleConfirmPasswordBtn, confirmPasswordInput);

  /* ==========================================================================
     2. GESTIÓN DE ERRORES Y LIMPIEZA EN TIEMPO REAL
     ========================================================================== */
  const setError = (group, errorElement, inputElement, message) => {
    group.classList.add('has-error');
    errorElement.textContent = message;
    if (inputElement) inputElement.setAttribute('aria-invalid', 'true');
  };

  const clearError = (group, errorElement, inputElement) => {
    group.classList.remove('has-error');
    errorElement.textContent = '';
    if (inputElement) inputElement.removeAttribute('aria-invalid');
  };

  const hideAlerts = () => {
    if (registerAlertError) registerAlertError.hidden = true;
    if (registerAlertSuccess) registerAlertSuccess.hidden = true;
  };

  // Limpiar errores automáticamente al escribir / interactuar
  fullnameInput.addEventListener('input', () => {
    if (groupFullname.classList.contains('has-error')) clearError(groupFullname, fullnameErrorMsg, fullnameInput);
    hideAlerts();
  });

  emailInput.addEventListener('input', () => {
    if (groupEmail.classList.contains('has-error')) clearError(groupEmail, emailErrorMsg, emailInput);
    hideAlerts();
  });

  phoneInput.addEventListener('input', () => {
    if (groupPhone.classList.contains('has-error')) clearError(groupPhone, phoneErrorMsg, phoneInput);
    hideAlerts();
  });

  passwordInput.addEventListener('input', () => {
    if (groupPassword.classList.contains('has-error')) clearError(groupPassword, passwordErrorMsg, passwordInput);
    hideAlerts();
  });

  confirmPasswordInput.addEventListener('input', () => {
    if (groupConfirmPassword.classList.contains('has-error')) clearError(groupConfirmPassword, confirmPasswordErrorMsg, confirmPasswordInput);
    hideAlerts();
  });

  termsCheckbox.addEventListener('change', () => {
    if (groupTerms.classList.contains('has-error')) clearError(groupTerms, termsErrorMsg, termsCheckbox);
    hideAlerts();
  });

  /* ==========================================================================
     3. CONTROL DEL ESTADO "CARGANDO" (LOADING)
     ========================================================================== */
  const setLoadingState = (isLoading) => {
    if (isLoading) {
      btnSubmit.classList.add('is-loading');
      btnSubmit.disabled = true;
      btnSubmitText.textContent = 'Creando cuenta...';
      fullnameInput.disabled = true;
      emailInput.disabled = true;
      phoneInput.disabled = true;
      passwordInput.disabled = true;
      confirmPasswordInput.disabled = true;
      termsCheckbox.disabled = true;
      if (togglePasswordBtn) togglePasswordBtn.disabled = true;
      if (toggleConfirmPasswordBtn) toggleConfirmPasswordBtn.disabled = true;
    } else {
      btnSubmit.classList.remove('is-loading');
      btnSubmit.disabled = false;
      btnSubmitText.textContent = 'Crear cuenta';
      fullnameInput.disabled = false;
      emailInput.disabled = false;
      phoneInput.disabled = false;
      passwordInput.disabled = false;
      confirmPasswordInput.disabled = false;
      termsCheckbox.disabled = false;
      if (togglePasswordBtn) togglePasswordBtn.disabled = false;
      if (toggleConfirmPasswordBtn) toggleConfirmPasswordBtn.disabled = false;
    }
  };

  /* ==========================================================================
     4. VALIDACIÓN Y ENVÍO DEL FORMULARIO
     ========================================================================== */
  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    hideAlerts();

    const fullnameVal = fullnameInput.value.trim();
    const emailVal = emailInput.value.trim();
    const phoneVal = phoneInput.value.trim();
    const passwordVal = passwordInput.value;
    const confirmPasswordVal = confirmPasswordInput.value;
    const isTermsAccepted = termsCheckbox.checked;

    let hasErrors = false;
    let firstInvalidElement = null;

    // 1. Validar Nombre Completo
    if (!fullnameVal) {
      setError(groupFullname, fullnameErrorMsg, fullnameInput, 'El nombre completo es requerido.');
      hasErrors = true;
      if (!firstInvalidElement) firstInvalidElement = fullnameInput;
    } else {
      clearError(groupFullname, fullnameErrorMsg, fullnameInput);
    }

    // 2. Validar Correo Electrónico
    if (!emailVal) {
      setError(groupEmail, emailErrorMsg, emailInput, 'El correo electrónico es requerido.');
      hasErrors = true;
      if (!firstInvalidElement) firstInvalidElement = emailInput;
    } else if (!emailRegex.test(emailVal)) {
      setError(groupEmail, emailErrorMsg, emailInput, 'Ingrese un correo electrónico válido.');
      hasErrors = true;
      if (!firstInvalidElement) firstInvalidElement = emailInput;
    } else {
      clearError(groupEmail, emailErrorMsg, emailInput);
    }

    // 3. Validar Teléfono
    if (!phoneVal) {
      setError(groupPhone, phoneErrorMsg, phoneInput, 'El número de teléfono es requerido.');
      hasErrors = true;
      if (!firstInvalidElement) firstInvalidElement = phoneInput;
    } else {
      clearError(groupPhone, phoneErrorMsg, phoneInput);
    }

    // 4. Validar Contraseña
    if (!passwordVal) {
      setError(groupPassword, passwordErrorMsg, passwordInput, 'La contraseña es requerida.');
      hasErrors = true;
      if (!firstInvalidElement) firstInvalidElement = passwordInput;
    } else if (passwordVal.length < 6) {
      setError(groupPassword, passwordErrorMsg, passwordInput, 'La contraseña debe tener al menos 6 caracteres.');
      hasErrors = true;
      if (!firstInvalidElement) firstInvalidElement = passwordInput;
    } else {
      clearError(groupPassword, passwordErrorMsg, passwordInput);
    }

    // 5. Validar Confirmación de Contraseña y Coincidencia
    if (!confirmPasswordVal) {
      setError(groupConfirmPassword, confirmPasswordErrorMsg, confirmPasswordInput, 'Debe confirmar su contraseña.');
      hasErrors = true;
      if (!firstInvalidElement) firstInvalidElement = confirmPasswordInput;
    } else if (passwordVal !== confirmPasswordVal) {
      setError(groupConfirmPassword, confirmPasswordErrorMsg, confirmPasswordInput, 'Las contraseñas no coinciden.');
      hasErrors = true;
      if (!firstInvalidElement) firstInvalidElement = confirmPasswordInput;
    } else {
      clearError(groupConfirmPassword, confirmPasswordErrorMsg, confirmPasswordInput);
    }

    // 6. Validar Términos y Condiciones
    if (!isTermsAccepted) {
      setError(groupTerms, termsErrorMsg, termsCheckbox, 'Debe aceptar los términos y condiciones.');
      hasErrors = true;
      if (!firstInvalidElement) firstInvalidElement = termsCheckbox;
    } else {
      clearError(groupTerms, termsErrorMsg, termsCheckbox);
    }

    // Si existen errores, detener y enfocar primer campo
    if (hasErrors) {
      if (firstInvalidElement) firstInvalidElement.focus();
      return;
    }

    // ESTADO: CARGANDO / PROCESANDO
    setLoadingState(true);

    // Simulación de creación de cuenta (1.4 segundos)
    setTimeout(() => {
      setLoadingState(false);

      // ESTADO: CUENTA CREADA CORRECTAMENTE
      registerAlertSuccess.hidden = false;
      registerForm.reset();
      btnSubmit.disabled = true;

      // Redirección automática a la pantalla de Login tras 1.8 segundos
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 1800);
    }, 1400);
  });

  /* ==========================================================================
     5. BOTÓN DE AYUDA DISCRETO (?)
     ========================================================================== */
  if (btnHelp && helpPopover && btnCloseHelp) {
    btnHelp.addEventListener('click', (e) => {
      e.stopPropagation();
      helpPopover.hidden = !helpPopover.hidden;
    });

    btnCloseHelp.addEventListener('click', () => {
      helpPopover.hidden = true;
    });

    document.addEventListener('click', (e) => {
      if (!helpPopover.contains(e.target) && e.target !== btnHelp) {
        helpPopover.hidden = true;
      }
    });
  }

  /* ==========================================================================
     6. MODAL DE TÉRMINOS Y CONDICIONES
     ========================================================================== */
  const openTermsModal = (title, content) => {
    modalTitle.textContent = title;
    modalBody.innerHTML = content;
    actionModal.hidden = false;
  };

  const closeModal = () => {
    actionModal.hidden = true;
  };

  if (linkTerms) {
    linkTerms.addEventListener('click', (e) => {
      e.preventDefault();
      openTermsModal(
        'Términos y Condiciones',
        '<p>Al utilizar el <strong>Sistema de Registro de Ganado</strong>, usted se compromete a mantener la veracidad de los datos registrados sobre trazabilidad, sanidad y genealogía de sus hatos.</p><br><p>La plataforma garantiza la confidencialidad de la información productiva de cada ganadería registrada.</p>'
      );
    });
  }

  if (linkPrivacy) {
    linkPrivacy.addEventListener('click', (e) => {
      e.preventDefault();
      openTermsModal(
        'Política de Privacidad',
        '<p>Sus datos personales y registros de explotación ganadera están protegidos con los más altos estándares de privacidad y no serán compartidos con terceros sin su consentimiento explícito.</p>'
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

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (actionModal && !actionModal.hidden) closeModal();
      if (helpPopover && !helpPopover.hidden) helpPopover.hidden = true;
    }
  });
});
