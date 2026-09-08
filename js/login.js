/**
 * Sistema de Registro de Ganado - Lógica del Login & Recuperación de Contraseña
 * Validaciones en tiempo real, flujo interactivo de 3 pasos (Teléfono/Correo -> OTP 4 dígitos -> Nueva Contraseña),
 * control de acceso y feedback visual.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Referencias al Formulario de Login
  const loginForm = document.getElementById('login-form');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const rememberMeCheckbox = document.getElementById('remember-me');
  const togglePasswordBtn = document.getElementById('toggle-password');
  const btnSubmit = document.getElementById('btn-submit');
  const btnSubmitText = btnSubmit ? btnSubmit.querySelector('.btn-text') : null;

  // Precargar último correo registrado si existe
  try {
    const lastEmail = localStorage.getItem('last_registered_email');
    if (lastEmail && emailInput && !emailInput.value) {
      emailInput.value = lastEmail;
    }
  } catch (e) {}

  // Grupos y Contenedores de Error del Login
  const groupEmail = document.getElementById('group-email');
  const groupPassword = document.getElementById('group-password');
  const emailErrorMsg = document.getElementById('email-error');
  const passwordErrorMsg = document.getElementById('password-error');

  // Alertas del Login & Flash Toasts
  const credentialsAlert = document.getElementById('credentials-alert');
  const credentialsAlertText = document.getElementById('credentials-alert-text');
  const unverifiedAlert = document.getElementById('unverified-alert');
  const btnQuickVerifyLogin = document.getElementById('btn-quick-verify-login');
  const successAlert = document.getElementById('success-alert');
  const flashToast = document.getElementById('flash-toast');
  const flashToastText = document.getElementById('flash-toast-text');
  const btnCloseToast = document.getElementById('btn-close-toast');

  // Comprobar mensajes flash de cierre de sesión o verificación de correo
  const urlParams = new URLSearchParams(window.location.search);
  const isLogoutParam = urlParams.get('logout') === 'true';
  const isSessionClosed = localStorage.getItem('session_just_closed') === 'true' || isLogoutParam;
  const isEmailVerifiedNotice = localStorage.getItem('email_verified_notice') === 'true';

  if (flashToast && flashToastText) {
    if (isSessionClosed) {
      flashToastText.textContent = 'Has cerrado sesión de forma segura.';
      flashToast.hidden = false;
      localStorage.removeItem('session_just_closed');
    } else if (isEmailVerifiedNotice) {
      flashToastText.textContent = '¡Correo verificado con éxito! Ya puedes iniciar sesión.';
      flashToast.hidden = false;
      localStorage.removeItem('email_verified_notice');
    }
  }

  if (btnCloseToast && flashToast) {
    btnCloseToast.addEventListener('click', () => {
      flashToast.hidden = true;
    });
    // Auto-ocultar toast después de 5s
    setTimeout(() => {
      flashToast.hidden = true;
    }, 5000);
  }

  // Base de datos de cuentas demo con perfiles y roles asignados
  const DEFAULT_USERS = [
    {
      email: 'admin@ganado.com',
      password: 'ganado123',
      firstname: 'Carlos',
      lastname: 'Mendoza',
      fullname: 'Carlos Mendoza',
      role: 'Administrador / Dueño de Rancho',
      isEmailVerified: true,
      trialDays: 10
    },
    {
      email: 'correo@ejemplo.com',
      password: 'ganado123',
      firstname: 'Jorge',
      lastname: 'Morales',
      fullname: 'Jorge Morales',
      role: 'Ganadero Productor',
      isEmailVerified: true,
      trialDays: 10
    },
    {
      email: 'vet@ganado.com',
      password: 'ganado123',
      firstname: 'Sofía',
      lastname: 'Rivas',
      fullname: 'Dra. Sofía Rivas',
      role: 'Médico Veterinario',
      isEmailVerified: true,
      trialDays: 10
    },
    {
      email: 'demo@rancho.bo',
      password: '123456',
      firstname: 'Mateo',
      lastname: 'Villalba',
      fullname: 'Mateo Villalba',
      role: 'Capataz / Operador de Campo',
      isEmailVerified: true,
      trialDays: 10
    }
  ];

  // Ayuda
  const btnHelp = document.getElementById('btn-help');
  const helpPopover = document.getElementById('help-popover');
  const btnCloseHelp = document.getElementById('btn-close-help');

  // Modal Multi-Paso de Recuperación de Contraseña
  const btnForgotPassword = document.getElementById('btn-forgot-password');
  const actionModal = document.getElementById('action-modal');
  const modalClose = document.getElementById('modal-close');
  const recoveryAlertError = document.getElementById('recovery-alert-error');
  const recoveryAlertErrorText = document.getElementById('recovery-alert-error-text');

  // Pasos del Modal
  const dotStep1 = document.getElementById('dot-step-1');
  const dotStep2 = document.getElementById('dot-step-2');
  const dotStep3 = document.getElementById('dot-step-3');

  const recoveryStep1 = document.getElementById('recovery-step-1');
  const recoveryStep2 = document.getElementById('recovery-step-2');
  const recoveryStep3 = document.getElementById('recovery-step-3');
  const recoveryStepSuccess = document.getElementById('recovery-step-success');

  // Paso 1
  const formRecoveryStep1 = document.getElementById('form-recovery-step-1');
  const recoveryPhoneInput = document.getElementById('recovery-phone');
  const recoveryEmailInput = document.getElementById('recovery-email');
  const groupRecoveryPhone = document.getElementById('group-recovery-phone');
  const groupRecoveryEmail = document.getElementById('group-recovery-email');
  const recoveryPhoneError = document.getElementById('recovery-phone-error');
  const recoveryEmailError = document.getElementById('recovery-email-error');

  // Paso 2 (OTP)
  const formRecoveryStep2 = document.getElementById('form-recovery-step-2');
  const otpInputs = [
    document.getElementById('otp-1'),
    document.getElementById('otp-2'),
    document.getElementById('otp-3'),
    document.getElementById('otp-4')
  ];
  const groupRecoveryOtp = document.getElementById('group-recovery-otp');
  const recoveryOtpError = document.getElementById('recovery-otp-error');
  const btnRecoveryBack1 = document.getElementById('btn-recovery-back-1');
  const btnResendOtp = document.getElementById('btn-resend-otp');

  // Paso 3 (Nueva Contraseña)
  const formRecoveryStep3 = document.getElementById('form-recovery-step-3');
  const recoveryNewPasswordInput = document.getElementById('recovery-new-password');
  const recoveryConfirmPasswordInput = document.getElementById('recovery-confirm-password');
  const toggleRecoveryPasswordBtn = document.getElementById('toggle-recovery-password');
  const toggleRecoveryConfirmBtn = document.getElementById('toggle-recovery-confirm');
  const groupRecoveryPass = document.getElementById('group-recovery-pass');
  const groupRecoveryConfirm = document.getElementById('group-recovery-confirm');
  const recoveryNewPassError = document.getElementById('recovery-new-pass-error');
  const recoveryConfirmError = document.getElementById('recovery-confirm-error');
  const btnRecoveryBack2 = document.getElementById('btn-recovery-back-2');
  const btnRecoverySave = document.getElementById('btn-recovery-save');
  const btnRecoveryFinish = document.getElementById('btn-recovery-finish');

  // Expresión regular para validación de correo
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  /* ==========================================================================
     1. MOSTRAR / OCULTAR CONTRASEÑA (LOGIN & RECOVERY)
     ========================================================================== */
  const setupToggle = (toggleBtn, targetInput) => {
    if (!toggleBtn || !targetInput) return;
    toggleBtn.addEventListener('click', () => {
      const isPassword = targetInput.getAttribute('type') === 'password';
      if (isPassword) {
        targetInput.setAttribute('type', 'text');
        toggleBtn.classList.add('is-showing');
        toggleBtn.setAttribute('aria-label', 'Ocultar contraseña');
      } else {
        targetInput.setAttribute('type', 'password');
        toggleBtn.classList.remove('is-showing');
        toggleBtn.setAttribute('aria-label', 'Mostrar contraseña');
      }
    });
  };

  setupToggle(togglePasswordBtn, passwordInput);
  setupToggle(toggleRecoveryPasswordBtn, recoveryNewPasswordInput);
  setupToggle(toggleRecoveryConfirmBtn, recoveryConfirmPasswordInput);

  /* ==========================================================================
     2. GESTIÓN DE ERRORES DEL FORMULARIO DE LOGIN
     ========================================================================== */
  const setEmailError = (message) => {
    if (groupEmail) {
      groupEmail.classList.remove('is-valid');
      groupEmail.classList.add('has-error');
    }
    if (emailErrorMsg) emailErrorMsg.textContent = message;
    if (emailInput) emailInput.setAttribute('aria-invalid', 'true');
  };

  const setEmailValid = () => {
    if (groupEmail) {
      groupEmail.classList.remove('has-error');
      groupEmail.classList.add('is-valid');
    }
    if (emailErrorMsg) emailErrorMsg.textContent = '';
    if (emailInput) emailInput.removeAttribute('aria-invalid');
  };

  const clearEmailState = () => {
    if (groupEmail) {
      groupEmail.classList.remove('has-error');
      groupEmail.classList.remove('is-valid');
    }
    if (emailErrorMsg) emailErrorMsg.textContent = '';
    if (emailInput) emailInput.removeAttribute('aria-invalid');
  };

  const setPasswordError = (message) => {
    if (groupPassword) {
      groupPassword.classList.remove('is-valid');
      groupPassword.classList.add('has-error');
    }
    if (passwordErrorMsg) passwordErrorMsg.textContent = message;
    if (passwordInput) passwordInput.setAttribute('aria-invalid', 'true');
  };

  const setPasswordValid = () => {
    if (groupPassword) {
      groupPassword.classList.remove('has-error');
      groupPassword.classList.add('is-valid');
    }
    if (passwordErrorMsg) passwordErrorMsg.textContent = '';
    if (passwordInput) passwordInput.removeAttribute('aria-invalid');
  };

  const clearPasswordState = () => {
    if (groupPassword) {
      groupPassword.classList.remove('has-error');
      groupPassword.classList.remove('is-valid');
    }
    if (passwordErrorMsg) passwordErrorMsg.textContent = '';
    if (passwordInput) passwordInput.removeAttribute('aria-invalid');
  };

  const hideAlerts = () => {
    if (credentialsAlert) credentialsAlert.hidden = true;
    if (unverifiedAlert) unverifiedAlert.hidden = true;
    if (successAlert) successAlert.hidden = true;
  };

  function validateLoginEmail(isBlur = false) {
    const val = emailInput.value.trim();
    if (!val) {
      if (isBlur) setEmailError('El correo electrónico es requerido.');
      else clearEmailState();
      return false;
    }
    if (!val.includes('@')) {
      if (isBlur) setEmailError("Falta el símbolo '@' en el correo.");
      return false;
    }
    if (!emailRegex.test(val)) {
      if (isBlur) setEmailError('Ingrese un formato de correo válido (ej. correo@ejemplo.com).');
      return false;
    }
    setEmailValid();
    return true;
  }

  function validateLoginPassword(isBlur = false) {
    const val = passwordInput.value;
    if (!val) {
      if (isBlur) setPasswordError('La contraseña es requerida.');
      else clearPasswordState();
      return false;
    }
    setPasswordValid();
    return true;
  }

  if (emailInput) {
    emailInput.addEventListener('input', () => {
      const sanitized = emailInput.value.replace(/\s/g, '');
      if (emailInput.value !== sanitized) emailInput.value = sanitized;
      validateLoginEmail(false);
      hideAlerts();
    });

    emailInput.addEventListener('blur', () => {
      validateLoginEmail(true);
    });
  }

  if (passwordInput) {
    passwordInput.addEventListener('input', () => {
      validateLoginPassword(false);
      hideAlerts();
    });

    passwordInput.addEventListener('blur', () => {
      validateLoginPassword(true);
    });
  }

  /* ==========================================================================
     3. CONTROL DEL ESTADO "CARGANDO" (LOGIN)
     ========================================================================== */
  const setLoadingState = (isLoading) => {
    if (!btnSubmit) return;
    if (isLoading) {
      btnSubmit.classList.add('is-loading');
      btnSubmit.disabled = true;
      if (btnSubmitText) btnSubmitText.textContent = 'Iniciando sesión...';
      if (emailInput) emailInput.disabled = true;
      if (passwordInput) passwordInput.disabled = true;
      if (rememberMeCheckbox) rememberMeCheckbox.disabled = true;
      if (togglePasswordBtn) togglePasswordBtn.disabled = true;
    } else {
      btnSubmit.classList.remove('is-loading');
      btnSubmit.disabled = false;
      if (btnSubmitText) btnSubmitText.textContent = 'Iniciar sesión';
      if (emailInput) emailInput.disabled = false;
      if (passwordInput) passwordInput.disabled = false;
      if (rememberMeCheckbox) rememberMeCheckbox.disabled = false;
      if (togglePasswordBtn) togglePasswordBtn.disabled = false;
    }
  };

  /* ==========================================================================
     4. ENVÍO DEL FORMULARIO DE LOGIN (E1 T2)
     ========================================================================== */
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    hideAlerts();

    const isEmailValid = validateLoginEmail(true);
    const isPasswordValid = validateLoginPassword(true);

    if (!isEmailValid || !isPasswordValid) {
      if (!isEmailValid) emailInput.focus();
      else passwordInput.focus();
      return;
    }

    const emailValue = emailInput.value.trim().toLowerCase();
    const passwordValue = passwordInput.value;

    setLoadingState(true);

    setTimeout(() => {
      setLoadingState(false);

      // Buscar usuario en defaults o en localStorage
      let matchedUser = DEFAULT_USERS.find(u => u.email === emailValue && u.password === passwordValue);

      if (!matchedUser) {
        try {
          const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
          matchedUser = users.find(u => u.email === emailValue && u.password === passwordValue);
        } catch (err) {
          console.warn('Error leyendo usuarios de localStorage:', err);
        }
      }

      if (matchedUser) {
        // Verificar si el correo no ha sido confirmado
        if (matchedUser.isEmailVerified === false) {
          if (unverifiedAlert) {
            unverifiedAlert.hidden = false;
          }
          if (btnQuickVerifyLogin) {
            btnQuickVerifyLogin.onclick = () => {
              // Auto-verificar el correo
              try {
                const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
                const updated = users.map(u => u.email === matchedUser.email ? { ...u, isEmailVerified: true } : u);
                localStorage.setItem('registered_users', JSON.stringify(updated));
                matchedUser.isEmailVerified = true;
              } catch (e) {}
              unverifiedAlert.hidden = true;
              proceedLogin(matchedUser);
            };
          }
          return;
        }

        proceedLogin(matchedUser);
      } else {
        credentialsAlertText.textContent = 'El correo electrónico o la contraseña son incorrectos.';
        credentialsAlert.hidden = false;
        setPasswordError('Contraseña incorrecta');
        passwordInput.value = '';
        passwordInput.focus();
      }
    }, 900);
  });

  // Función para guardar sesión activa y redirigir al Dashboard (E1 T2 & E1 T3)
  function proceedLogin(user) {
    const sessionData = {
      id: user.id || 'usr_' + Date.now(),
      fullname: user.fullname || `${user.firstname} ${user.lastname || ''}`.trim(),
      firstname: user.firstname || 'Usuario',
      lastname: user.lastname || '',
      email: user.email,
      role: user.role || 'Administrador / Dueño de Rancho',
      trialDays: user.trialDays || 10,
      trialExpiresAt: user.trialExpiresAt || new Date(Date.now() + 10 * 86400000).toISOString(),
      isEmailVerified: true,
      loggedInAt: new Date().toISOString(),
      rememberMe: rememberMeCheckbox ? rememberMeCheckbox.checked : true
    };

    // Guardar en sesión
    localStorage.setItem('auth_session', JSON.stringify(sessionData));
    sessionStorage.setItem('auth_session', JSON.stringify(sessionData));

    const successMessage = `¡Bienvenido, ${sessionData.firstname}! Acceso concedido (${sessionData.role}). Redirigiendo a GanadoIA...`;
    const successMessageEl = successAlert.querySelector('.alert-message');
    if (successMessageEl) successMessageEl.textContent = successMessage;

    successAlert.hidden = false;
    loginForm.reset();
    clearEmailState();
    clearPasswordState();

    // Redirección suave al Dashboard
    setTimeout(() => {
      window.location.href = 'dashboard.html';
    }, 900);
  }

  /* ==========================================================================
     5. FLUJO INTERACTIVO DE RECUPERACIÓN DE CONTRASEÑA (3 PASOS)
     ========================================================================== */

  let recoveryData = {
    phone: '',
    email: '',
    otp: '',
    newPassword: ''
  };

  const showRecoveryError = (msg) => {
    if (recoveryAlertError) {
      recoveryAlertErrorText.textContent = msg;
      recoveryAlertError.hidden = false;
    }
  };

  const hideRecoveryError = () => {
    if (recoveryAlertError) {
      recoveryAlertError.hidden = true;
    }
  };

  const setGroupError = (group, errorEl, inputEl, message) => {
    if (group) {
      group.classList.remove('is-valid');
      group.classList.add('has-error');
    }
    if (errorEl) errorEl.textContent = message;
    if (inputEl) inputEl.setAttribute('aria-invalid', 'true');
  };

  const setGroupValid = (group, errorEl, inputEl) => {
    if (group) {
      group.classList.remove('has-error');
      group.classList.add('is-valid');
    }
    if (errorEl) errorEl.textContent = '';
    if (inputEl) inputEl.removeAttribute('aria-invalid');
  };

  const clearGroupState = (group, errorEl, inputEl) => {
    if (group) {
      group.classList.remove('has-error');
      group.classList.remove('is-valid');
    }
    if (errorEl) errorEl.textContent = '';
    if (inputEl) inputEl.removeAttribute('aria-invalid');
  };

  // Navegación entre pasos
  const goToRecoveryStep = (stepNumber) => {
    hideRecoveryError();
    
    // Ocultar todos los pasos
    if (recoveryStep1) recoveryStep1.hidden = true;
    if (recoveryStep2) recoveryStep2.hidden = true;
    if (recoveryStep3) recoveryStep3.hidden = true;
    if (recoveryStepSuccess) recoveryStepSuccess.hidden = true;

    // Reset de puntos indicadores
    [dotStep1, dotStep2, dotStep3].forEach(dot => {
      if (dot) {
        dot.classList.remove('is-active');
        dot.classList.remove('is-complete');
      }
    });

    if (stepNumber === 1) {
      if (recoveryStep1) recoveryStep1.hidden = false;
      if (dotStep1) dotStep1.classList.add('is-active');
      if (recoveryPhoneInput) recoveryPhoneInput.focus();
    } else if (stepNumber === 2) {
      if (recoveryStep2) recoveryStep2.hidden = false;
      if (dotStep1) dotStep1.classList.add('is-complete');
      if (dotStep2) dotStep2.classList.add('is-active');
      if (otpInputs[0]) otpInputs[0].focus();
    } else if (stepNumber === 3) {
      if (recoveryStep3) recoveryStep3.hidden = false;
      if (dotStep1) dotStep1.classList.add('is-complete');
      if (dotStep2) dotStep2.classList.add('is-complete');
      if (dotStep3) dotStep3.classList.add('is-active');
      if (recoveryNewPasswordInput) recoveryNewPasswordInput.focus();
    } else if (stepNumber === 4) {
      if (recoveryStepSuccess) recoveryStepSuccess.hidden = false;
      if (dotStep1) dotStep1.classList.add('is-complete');
      if (dotStep2) dotStep2.classList.add('is-complete');
      if (dotStep3) dotStep3.classList.add('is-complete');
    }
  };

  const resetRecoveryModal = () => {
    recoveryData = { phone: '', email: '', otp: '', newPassword: '' };
    hideRecoveryError();
    if (formRecoveryStep1) formRecoveryStep1.reset();
    if (formRecoveryStep2) formRecoveryStep2.reset();
    if (formRecoveryStep3) formRecoveryStep3.reset();

    clearGroupState(groupRecoveryPhone, recoveryPhoneError, recoveryPhoneInput);
    clearGroupState(groupRecoveryEmail, recoveryEmailError, recoveryEmailInput);
    clearGroupState(groupRecoveryOtp, recoveryOtpError, null);
    clearGroupState(groupRecoveryPass, recoveryNewPassError, recoveryNewPasswordInput);
    clearGroupState(groupRecoveryConfirm, recoveryConfirmError, recoveryConfirmPasswordInput);

    otpInputs.forEach(input => {
      if (input) {
        input.value = '';
        input.classList.remove('has-error');
      }
    });

    goToRecoveryStep(1);
  };

  // Abrir Modal
  if (btnForgotPassword) {
    btnForgotPassword.addEventListener('click', (e) => {
      e.preventDefault();
      resetRecoveryModal();
      if (actionModal) actionModal.hidden = false;
    });
  }

  const closeRecoveryModal = () => {
    if (actionModal) actionModal.hidden = true;
  };

  if (modalClose) modalClose.addEventListener('click', closeRecoveryModal);

  /* --- PASO 1: VALIDACIÓN Y BLOQUEO DE TELÉFONO / CORREO --- */
  if (recoveryPhoneInput) {
    // Bloquear letras en tiempo real en teléfono
    recoveryPhoneInput.addEventListener('keydown', (e) => {
      if (['Backspace', 'Tab', 'Delete', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) return;
      if (e.ctrlKey || e.metaKey) return;
      if (!/^[0-9+\s()\-]$/.test(e.key)) {
        e.preventDefault();
      }
    });

    recoveryPhoneInput.addEventListener('input', () => {
      const sanitized = recoveryPhoneInput.value.replace(/[^0-9+\s()\-]/g, '');
      if (recoveryPhoneInput.value !== sanitized) recoveryPhoneInput.value = sanitized;
      validateRecoveryPhone(false);
      hideRecoveryError();
    });

    recoveryPhoneInput.addEventListener('blur', () => {
      validateRecoveryPhone(true);
    });
  }

  function validateRecoveryPhone(isBlur = false) {
    const val = recoveryPhoneInput.value.trim();
    if (!val) {
      if (isBlur) setGroupError(groupRecoveryPhone, recoveryPhoneError, recoveryPhoneInput, 'El teléfono es requerido.');
      else clearGroupState(groupRecoveryPhone, recoveryPhoneError, recoveryPhoneInput);
      return false;
    }
    const digits = val.replace(/\D/g, '');
    if (digits.length < 7) {
      if (isBlur) setGroupError(groupRecoveryPhone, recoveryPhoneError, recoveryPhoneInput, 'Ingrese al menos 7 dígitos.');
      return false;
    }
    setGroupValid(groupRecoveryPhone, recoveryPhoneError, recoveryPhoneInput);
    return true;
  }

  if (recoveryEmailInput) {
    recoveryEmailInput.addEventListener('input', () => {
      const sanitized = recoveryEmailInput.value.replace(/\s/g, '');
      if (recoveryEmailInput.value !== sanitized) recoveryEmailInput.value = sanitized;
      validateRecoveryEmail(false);
      hideRecoveryError();
    });

    recoveryEmailInput.addEventListener('blur', () => {
      validateRecoveryEmail(true);
    });
  }

  function validateRecoveryEmail(isBlur = false) {
    const val = recoveryEmailInput.value.trim();
    if (!val) {
      if (isBlur) setGroupError(groupRecoveryEmail, recoveryEmailError, recoveryEmailInput, 'El correo es requerido.');
      else clearGroupState(groupRecoveryEmail, recoveryEmailError, recoveryEmailInput);
      return false;
    }
    if (!val.includes('@')) {
      if (isBlur) setGroupError(groupRecoveryEmail, recoveryEmailError, recoveryEmailInput, "Falta el símbolo '@' en el correo.");
      return false;
    }
    if (!emailRegex.test(val)) {
      if (isBlur) setGroupError(groupRecoveryEmail, recoveryEmailError, recoveryEmailInput, 'Ingrese un formato de correo válido.');
      return false;
    }
    setGroupValid(groupRecoveryEmail, recoveryEmailError, recoveryEmailInput);
    return true;
  }

  if (formRecoveryStep1) {
    formRecoveryStep1.addEventListener('submit', (e) => {
      e.preventDefault();
      hideRecoveryError();

      const isPhoneValid = validateRecoveryPhone(true);
      const isEmailValid = validateRecoveryEmail(true);

      if (!isPhoneValid || !isEmailValid) {
        showRecoveryError('Por favor complete su teléfono y correo correctamente.');
        if (!isPhoneValid) recoveryPhoneInput.focus();
        else recoveryEmailInput.focus();
        return;
      }

      recoveryData.phone = recoveryPhoneInput.value.trim();
      recoveryData.email = recoveryEmailInput.value.trim().toLowerCase();

      // Avanzar al Paso 2
      goToRecoveryStep(2);
    });
  }

  /* --- PASO 2: CAJAS OTP DE 4 DÍGITOS Y VALIDACIONES --- */
  otpInputs.forEach((input, index) => {
    if (!input) return;

    // Solo permitir dígitos 0-9
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace') {
        if (!input.value && index > 0) {
          otpInputs[index - 1].focus();
        }
        return;
      }
      if (['Tab', 'Delete', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) return;
      if (e.ctrlKey || e.metaKey) return;
      if (!/^[0-9]$/.test(e.key)) {
        e.preventDefault();
      }
    });

    // Auto-salto al siguiente dígito
    input.addEventListener('input', () => {
      const val = input.value.replace(/\D/g, '');
      input.value = val ? val[0] : '';
      input.classList.remove('has-error');
      if (recoveryOtpError) recoveryOtpError.textContent = '';
      hideRecoveryError();

      if (input.value && index < otpInputs.length - 1) {
        otpInputs[index + 1].focus();
      }
    });

    // Soporte para pegar código completo de 4 dígitos
    input.addEventListener('paste', (e) => {
      e.preventDefault();
      const pastedData = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '');
      if (pastedData) {
        for (let i = 0; i < otpInputs.length; i++) {
          if (pastedData[i]) {
            otpInputs[i].value = pastedData[i];
            otpInputs[i].classList.remove('has-error');
          }
        }
        const lastIndex = Math.min(pastedData.length, otpInputs.length) - 1;
        if (lastIndex >= 0) otpInputs[lastIndex].focus();
      }
    });
  });

  if (btnRecoveryBack1) {
    btnRecoveryBack1.addEventListener('click', () => {
      goToRecoveryStep(1);
    });
  }

  if (btnResendOtp) {
    btnResendOtp.addEventListener('click', () => {
      otpInputs.forEach(i => i.value = '');
      otpInputs[0].focus();
      if (recoveryOtpError) {
        recoveryOtpError.textContent = '¡Código reenviado con éxito! Revisa tu bandeja.';
        recoveryOtpError.style.color = '#2D6A4F';
      }
    });
  }

  if (formRecoveryStep2) {
    formRecoveryStep2.addEventListener('submit', (e) => {
      e.preventDefault();
      hideRecoveryError();

      const otpCode = otpInputs.map(i => i.value.trim()).join('');

      if (otpCode.length < 4) {
        otpInputs.forEach(i => {
          if (!i.value) i.classList.add('has-error');
        });
        if (recoveryOtpError) {
          recoveryOtpError.textContent = 'Ingrese el código OTP completo de 4 dígitos.';
          recoveryOtpError.style.color = 'var(--color-error)';
        }
        showRecoveryError('Debe ingresar los 4 dígitos del código OTP.');
        const firstEmpty = otpInputs.find(i => !i.value);
        if (firstEmpty) firstEmpty.focus();
        return;
      }

      recoveryData.otp = otpCode;
      goToRecoveryStep(3);
    });
  }

  /* --- PASO 3: NUEVA CONTRASEÑA Y VALIDACIONES --- */
  if (recoveryNewPasswordInput) {
    recoveryNewPasswordInput.addEventListener('input', () => {
      validateNewPass(false);
      if (recoveryConfirmPasswordInput.value) validateConfirmPass(false);
      hideRecoveryError();
    });

    recoveryNewPasswordInput.addEventListener('blur', () => {
      validateNewPass(true);
    });
  }

  function validateNewPass(isBlur = false) {
    const val = recoveryNewPasswordInput.value;
    if (!val) {
      if (isBlur) setGroupError(groupRecoveryPass, recoveryNewPassError, recoveryNewPasswordInput, 'La contraseña es requerida.');
      else clearGroupState(groupRecoveryPass, recoveryNewPassError, recoveryNewPasswordInput);
      return false;
    }
    if (val.length < 8) {
      if (isBlur) setGroupError(groupRecoveryPass, recoveryNewPassError, recoveryNewPasswordInput, 'La contraseña debe tener al menos 8 caracteres.');
      return false;
    }
    setGroupValid(groupRecoveryPass, recoveryNewPassError, recoveryNewPasswordInput);
    return true;
  }

  if (recoveryConfirmPasswordInput) {
    recoveryConfirmPasswordInput.addEventListener('input', () => {
      validateConfirmPass(false);
      hideRecoveryError();
    });

    recoveryConfirmPasswordInput.addEventListener('blur', () => {
      validateConfirmPass(true);
    });
  }

  function validateConfirmPass(isBlur = false) {
    const pass = recoveryNewPasswordInput.value;
    const confirm = recoveryConfirmPasswordInput.value;
    if (!confirm) {
      if (isBlur) setGroupError(groupRecoveryConfirm, recoveryConfirmError, recoveryConfirmPasswordInput, 'Debe confirmar su contraseña.');
      else clearGroupState(groupRecoveryConfirm, recoveryConfirmError, recoveryConfirmPasswordInput);
      return false;
    }
    if (pass !== confirm) {
      setGroupError(groupRecoveryConfirm, recoveryConfirmError, recoveryConfirmPasswordInput, 'Las contraseñas no coinciden.');
      return false;
    }
    setGroupValid(groupRecoveryConfirm, recoveryConfirmError, recoveryConfirmPasswordInput);
    return true;
  }

  if (btnRecoveryBack2) {
    btnRecoveryBack2.addEventListener('click', () => {
      goToRecoveryStep(2);
    });
  }

  if (formRecoveryStep3) {
    formRecoveryStep3.addEventListener('submit', (e) => {
      e.preventDefault();
      hideRecoveryError();

      const isPassValid = validateNewPass(true);
      const isConfirmValid = validateConfirmPass(true);

      if (!isPassValid || !isConfirmValid) {
        showRecoveryError('Por favor complete los campos de contraseña correctamente.');
        if (!isPassValid) recoveryNewPasswordInput.focus();
        else recoveryConfirmPasswordInput.focus();
        return;
      }

      recoveryData.newPassword = recoveryNewPasswordInput.value;

      // Actualizar contraseña en localStorage para persistencia local
      try {
        const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
        const targetIndex = users.findIndex(u => u.email === recoveryData.email);
        if (targetIndex !== -1) {
          users[targetIndex].password = recoveryData.newPassword;
          localStorage.setItem('registered_users', JSON.stringify(users));
        }
      } catch (err) {
        console.warn('Error al actualizar en localStorage:', err);
      }

      // Animación de guardado y paso de éxito
      if (btnRecoverySave) {
        btnRecoverySave.disabled = true;
        btnRecoverySave.textContent = 'Guardando...';
      }

      setTimeout(() => {
        if (btnRecoverySave) {
          btnRecoverySave.disabled = false;
          btnRecoverySave.textContent = 'Guardar';
        }
        goToRecoveryStep(4);
      }, 700);
    });
  }

  /* --- PASO 4: FINALIZAR Y VOLVER AL LOGIN --- */
  if (btnRecoveryFinish) {
    btnRecoveryFinish.addEventListener('click', () => {
      closeRecoveryModal();
      if (emailInput) {
        emailInput.value = recoveryData.email || emailInput.value;
        validateLoginEmail(true);
      }
      if (passwordInput) {
        passwordInput.value = '';
        passwordInput.focus();
      }
    });
  }

  /* ==========================================================================
     6. BOTÓN DE AYUDA DISCRETO (?)
     ========================================================================== */
  if (btnHelp && helpPopover && btnCloseHelp) {
    btnHelp.addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = helpPopover.hidden;
      helpPopover.hidden = !isHidden;
      btnHelp.setAttribute('aria-expanded', String(!isHidden));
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

  // Cerrar modal con clic fuera o Escape
  if (actionModal) {
    actionModal.addEventListener('click', (e) => {
      if (e.target === actionModal) closeRecoveryModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (actionModal && !actionModal.hidden) closeRecoveryModal();
      if (helpPopover && !helpPopover.hidden) helpPopover.hidden = true;
    }
  });
});
