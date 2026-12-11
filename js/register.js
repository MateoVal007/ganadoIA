/**
 * Sistema de Registro de Ganado - Lógica de Registro de Usuario
 * Validaciones estrictas en tiempo real, bloqueo de caracteres inválidos,
 * gestión de prueba de 10 días, máquina de estados y feedback visual.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Referencias al Formulario y Campos
  const registerForm = document.getElementById('register-form');
  const firstnameInput = document.getElementById('firstname');
  const lastnameInput = document.getElementById('lastname');
  const emailInput = document.getElementById('email');
  const phoneInput = document.getElementById('phone');
  const countrySelect = document.getElementById('country');
  const passwordInput = document.getElementById('password');
  const confirmPasswordInput = document.getElementById('confirm-password');
  const termsCheckbox = document.getElementById('terms');

  // Botones de Alternancia de Contraseña
  const togglePasswordBtn = document.getElementById('toggle-password');
  const toggleConfirmPasswordBtn = document.getElementById('toggle-confirm-password');

  // Botón de Envío
  const btnSubmit = document.getElementById('btn-submit');
  const btnSubmitText = btnSubmit ? btnSubmit.querySelector('.btn-text') : null;

  // Grupos y Mensajes de Error
  const groupFirstname = document.getElementById('group-firstname');
  const groupLastname = document.getElementById('group-lastname');
  const groupEmail = document.getElementById('group-email');
  const groupPhone = document.getElementById('group-phone');
  const groupCountry = document.getElementById('group-country');
  const roleSelect = document.getElementById('role');
  const groupRole = document.getElementById('group-role');
  const groupPassword = document.getElementById('group-password');
  const groupConfirmPassword = document.getElementById('group-confirm-password');
  const groupTerms = document.getElementById('group-terms');

  const firstnameErrorMsg = document.getElementById('firstname-error');
  const lastnameErrorMsg = document.getElementById('lastname-error');
  const emailErrorMsg = document.getElementById('email-error');
  const phoneErrorMsg = document.getElementById('phone-error');
  const countryErrorMsg = document.getElementById('country-error');
  const roleErrorMsg = document.getElementById('role-error');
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

  // Vistas del Registro y Verificación de Correo (E1 T4)
  const registerViewForm = document.getElementById('register-view-form');
  const registerViewSuccess = document.getElementById('register-view-success');
  const confirmedEmailDisplay = document.getElementById('confirmed-email-display');
  const redirectCounterText = document.getElementById('redirect-counter-text');
  const btnGotoLogin = document.getElementById('btn-goto-login');

  const otpEntrySection = document.getElementById('otp-entry-section');
  const otpSuccessSection = document.getElementById('otp-success-section');
  const simulatedCodeDisplay = document.getElementById('simulated-code-display');
  const btnQuickVerify = document.getElementById('btn-quick-verify');
  const formVerifyEmail = document.getElementById('form-verify-email');
  const btnVerifySubmit = document.getElementById('btn-verify-submit');
  const btnResendVerification = document.getElementById('btn-resend-verification');
  const resendTimerText = document.getElementById('resend-timer-text');
  const verificationAlertError = document.getElementById('verification-alert-error');
  const verificationAlertErrorText = document.getElementById('verification-alert-error-text');
  const verifiedRoleDisplay = document.getElementById('verified-role-display');

  const emailOtpInputs = [
    document.getElementById('email-otp-1'),
    document.getElementById('email-otp-2'),
    document.getElementById('email-otp-3'),
    document.getElementById('email-otp-4'),
    document.getElementById('email-otp-5'),
    document.getElementById('email-otp-6')
  ];

  let currentRegisteredUser = null;

  // Expresiones regulares
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const lettersOnlyRegex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]+$/;

  /* ==========================================================================
     1. MOSTRAR / OCULTAR CONTRASEÑAS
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
     2. GESTIÓN DE ESTADOS DE ERROR Y VALIDACIÓN
     ========================================================================== */
  const setError = (group, errorElement, inputElement, message) => {
    if (group) {
      group.classList.remove('is-valid');
      group.classList.add('has-error');
    }
    if (errorElement) errorElement.textContent = message;
    if (inputElement) inputElement.setAttribute('aria-invalid', 'true');
  };

  const setValid = (group, errorElement, inputElement) => {
    if (group) {
      group.classList.remove('has-error');
      group.classList.add('is-valid');
    }
    if (errorElement) errorElement.textContent = '';
    if (inputElement) inputElement.removeAttribute('aria-invalid');
  };

  const clearState = (group, errorElement, inputElement) => {
    if (group) {
      group.classList.remove('has-error');
      group.classList.remove('is-valid');
    }
    if (errorElement) errorElement.textContent = '';
    if (inputElement) inputElement.removeAttribute('aria-invalid');
  };

  const hideAlerts = () => {
    if (registerAlertError) registerAlertError.hidden = true;
    if (registerAlertSuccess) registerAlertSuccess.hidden = true;
  };

  /* ==========================================================================
     3. FILTROS Y RESTRICCIONES DE ENTRADA EN VIVO (BLOQUEO DE TECLAS)
     ========================================================================== */

  // A. RESTRICCIÓN DE TELÉFONO: Solo dígitos, '+', espacios, guiones y paréntesis
  if (phoneInput) {
    // Bloqueo de teclas no permitidas en tiempo real
    phoneInput.addEventListener('keydown', (e) => {
      // Permitir teclas de control: Backspace, Tab, Delete, Flechas, Enter, Home, End
      if (['Backspace', 'Tab', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Home', 'End'].includes(e.key)) {
        return;
      }
      // Permitir combinaciones Ctrl+A, Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+Z
      if (e.ctrlKey || e.metaKey) {
        return;
      }
      // Permitir números del 0 al 9 y símbolos +, -, (, ), espacio
      const allowedCharacters = /^[0-9+\s()\-]$/;
      if (!allowedCharacters.test(e.key)) {
        e.preventDefault(); // Bloquear la tecla inmediatamente
      }
    });

    // Limpieza automática al escribir o pegar
    phoneInput.addEventListener('input', () => {
      const originalVal = phoneInput.value;
      const sanitizedVal = originalVal.replace(/[^0-9+\s()\-]/g, '');
      if (originalVal !== sanitizedVal) {
        phoneInput.value = sanitizedVal;
      }
      validatePhone(false);
      hideAlerts();
    });

    phoneInput.addEventListener('blur', () => {
      validatePhone(true);
    });
  }

  // B. RESTRICCIÓN DE NOMBRE: Solo letras, tildes, espacios y guiones
  if (firstnameInput) {
    firstnameInput.addEventListener('keydown', (e) => {
      if (['Backspace', 'Tab', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Home', 'End'].includes(e.key)) return;
      if (e.ctrlKey || e.metaKey) return;
      
      // Bloquear números explícitamente
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        return;
      }
      // Permitir solo caracteres alfabéticos y signos válidos de nombres
      if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]$/.test(e.key)) {
        e.preventDefault();
      }
    });

    firstnameInput.addEventListener('input', () => {
      const sanitized = firstnameInput.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, '');
      if (firstnameInput.value !== sanitized) firstnameInput.value = sanitized;
      validateFirstname(false);
      hideAlerts();
    });

    firstnameInput.addEventListener('blur', () => {
      validateFirstname(true);
    });
  }

  // C. RESTRICCIÓN DE APELLIDOS: Solo letras, tildes, espacios y guiones
  if (lastnameInput) {
    lastnameInput.addEventListener('keydown', (e) => {
      if (['Backspace', 'Tab', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Home', 'End'].includes(e.key)) return;
      if (e.ctrlKey || e.metaKey) return;
      
      // Bloquear números explícitamente
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        return;
      }
      if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]$/.test(e.key)) {
        e.preventDefault();
      }
    });

    lastnameInput.addEventListener('input', () => {
      const sanitized = lastnameInput.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, '');
      if (lastnameInput.value !== sanitized) lastnameInput.value = sanitized;
      validateLastname(false);
      hideAlerts();
    });

    lastnameInput.addEventListener('blur', () => {
      validateLastname(true);
    });
  }

  // D. RESTRICCIÓN DE CORREO: Eliminar espacios en blanco
  if (emailInput) {
    emailInput.addEventListener('input', () => {
      const sanitized = emailInput.value.replace(/\s/g, '');
      if (emailInput.value !== sanitized) emailInput.value = sanitized;
      validateEmail(false);
      hideAlerts();
    });

    emailInput.addEventListener('blur', () => {
      validateEmail(true);
    });
  }

  // E. PAÍS
  if (countrySelect) {
    countrySelect.addEventListener('change', () => {
      validateCountry(true);
      hideAlerts();
    });
  }

  // E2. ROL EN EL SISTEMA
  if (roleSelect) {
    roleSelect.addEventListener('change', () => {
      validateRole(true);
      hideAlerts();
    });
  }

  // F. CONTRASEÑA
  if (passwordInput) {
    passwordInput.addEventListener('input', () => {
      validatePassword(false);
      if (confirmPasswordInput.value) {
        validateConfirmPassword(false);
      }
      hideAlerts();
    });

    passwordInput.addEventListener('blur', () => {
      validatePassword(true);
    });
  }

  // G. CONFIRMAR CONTRASEÑA
  if (confirmPasswordInput) {
    confirmPasswordInput.addEventListener('input', () => {
      validateConfirmPassword(false);
      hideAlerts();
    });

    confirmPasswordInput.addEventListener('blur', () => {
      validateConfirmPassword(true);
    });
  }

  // H. TÉRMINOS
  if (termsCheckbox) {
    termsCheckbox.addEventListener('change', () => {
      validateTerms(true);
      hideAlerts();
    });
  }

  /* ==========================================================================
     4. FUNCIONES DE VALIDACIÓN ESPECÍFICAS
     ========================================================================== */

  function validateFirstname(isBlur = false) {
    const val = firstnameInput.value.trim();
    if (!val) {
      if (isBlur) setError(groupFirstname, firstnameErrorMsg, firstnameInput, 'El nombre es obligatorio.');
      else clearState(groupFirstname, firstnameErrorMsg, firstnameInput);
      return false;
    }
    if (val.length < 2) {
      if (isBlur) setError(groupFirstname, firstnameErrorMsg, firstnameInput, 'El nombre debe tener al menos 2 letras.');
      return false;
    }
    if (!lettersOnlyRegex.test(val)) {
      setError(groupFirstname, firstnameErrorMsg, firstnameInput, 'El nombre solo puede contener letras.');
      return false;
    }
    setValid(groupFirstname, firstnameErrorMsg, firstnameInput);
    return true;
  }

  function validateLastname(isBlur = false) {
    const val = lastnameInput.value.trim();
    if (!val) {
      if (isBlur) setError(groupLastname, lastnameErrorMsg, lastnameInput, 'Los apellidos son obligatorios.');
      else clearState(groupLastname, lastnameErrorMsg, lastnameInput);
      return false;
    }
    if (val.length < 2) {
      if (isBlur) setError(groupLastname, lastnameErrorMsg, lastnameInput, 'Los apellidos deben tener al menos 2 letras.');
      return false;
    }
    if (!lettersOnlyRegex.test(val)) {
      setError(groupLastname, lastnameErrorMsg, lastnameInput, 'Los apellidos solo pueden contener letras.');
      return false;
    }
    setValid(groupLastname, lastnameErrorMsg, lastnameInput);
    return true;
  }

  function validateEmail(isBlur = false) {
    const val = emailInput.value.trim();
    if (!val) {
      if (isBlur) setError(groupEmail, emailErrorMsg, emailInput, 'El correo electrónico es obligatorio.');
      else clearState(groupEmail, emailErrorMsg, emailInput);
      return false;
    }
    if (!val.includes('@')) {
      if (isBlur) setError(groupEmail, emailErrorMsg, emailInput, "Falta el símbolo '@' en el correo.");
      return false;
    }
    if (!emailRegex.test(val)) {
      if (isBlur) setError(groupEmail, emailErrorMsg, emailInput, 'Ingrese un formato de correo válido (ej. usuario@empresa.com).');
      return false;
    }
    setValid(groupEmail, emailErrorMsg, emailInput);
    return true;
  }

  function validatePhone(isBlur = false) {
    const val = phoneInput.value.trim();
    if (!val) {
      clearState(groupPhone, phoneErrorMsg, phoneInput);
      return true;
    }
    const digitsOnly = val.replace(/\D/g, '');
    if (digitsOnly.length < 7) {
      if (isBlur) setError(groupPhone, phoneErrorMsg, phoneInput, 'El teléfono debe tener al menos 7 dígitos.');
      return false;
    }
    if (digitsOnly.length > 15) {
      if (isBlur) setError(groupPhone, phoneErrorMsg, phoneInput, 'El teléfono no puede exceder 15 dígitos.');
      return false;
    }
    setValid(groupPhone, phoneErrorMsg, phoneInput);
    return true;
  }

  function validateCountry(isBlur = false) {
    const val = countrySelect.value;
    if (!val) {
      if (isBlur) setError(groupCountry, countryErrorMsg, countrySelect, 'Seleccione un país de la lista.');
      return false;
    }
    setValid(groupCountry, countryErrorMsg, countrySelect);
    return true;
  }

  function validateRole(isBlur = false) {
    if (!roleSelect) return true;
    const val = roleSelect.value;
    if (!val) {
      if (isBlur) setError(groupRole, roleErrorMsg, roleSelect, 'Seleccione su rol en el sistema.');
      return false;
    }
    setValid(groupRole, roleErrorMsg, roleSelect);
    return true;
  }

  function validatePassword(isBlur = false) {
    const val = passwordInput.value;
    if (!val) {
      if (isBlur) setError(groupPassword, passwordErrorMsg, passwordInput, 'La contraseña es obligatoria.');
      else clearState(groupPassword, passwordErrorMsg, passwordInput);
      return false;
    }
    if (val.length < 8) {
      if (isBlur) setError(groupPassword, passwordErrorMsg, passwordInput, 'La contraseña debe tener al menos 8 caracteres.');
      return false;
    }
    setValid(groupPassword, passwordErrorMsg, passwordInput);
    return true;
  }

  function validateConfirmPassword(isBlur = false) {
    const passVal = passwordInput.value;
    const confirmVal = confirmPasswordInput.value;
    if (!confirmVal) {
      if (isBlur) setError(groupConfirmPassword, confirmPasswordErrorMsg, confirmPasswordInput, 'Debe confirmar su contraseña.');
      else clearState(groupConfirmPassword, confirmPasswordErrorMsg, confirmPasswordInput);
      return false;
    }
    if (passVal !== confirmVal) {
      setError(groupConfirmPassword, confirmPasswordErrorMsg, confirmPasswordInput, 'Las contraseñas no coinciden.');
      return false;
    }
    setValid(groupConfirmPassword, confirmPasswordErrorMsg, confirmPasswordInput);
    return true;
  }

  function validateTerms(isBlur = false) {
    const isChecked = termsCheckbox.checked;
    if (!isChecked) {
      if (isBlur) setError(groupTerms, termsErrorMsg, termsCheckbox, 'Debe aceptar los términos y la política de privacidad.');
      return false;
    }
    setValid(groupTerms, termsErrorMsg, termsCheckbox);
    return true;
  }

  /* ==========================================================================
     5. CONTROL DEL ESTADO "CARGANDO" (LOADING)
     ========================================================================== */
  const setLoadingState = (isLoading) => {
    if (!btnSubmit) return;
    if (isLoading) {
      btnSubmit.classList.add('is-loading');
      btnSubmit.disabled = true;
      if (btnSubmitText) btnSubmitText.textContent = 'Creando cuenta y activando prueba...';
      if (firstnameInput) firstnameInput.disabled = true;
      if (lastnameInput) lastnameInput.disabled = true;
      if (emailInput) emailInput.disabled = true;
      if (phoneInput) phoneInput.disabled = true;
      if (countrySelect) countrySelect.disabled = true;
      if (roleSelect) roleSelect.disabled = true;
      if (passwordInput) passwordInput.disabled = true;
      if (confirmPasswordInput) confirmPasswordInput.disabled = true;
      if (termsCheckbox) termsCheckbox.disabled = true;
      if (togglePasswordBtn) togglePasswordBtn.disabled = true;
      if (toggleConfirmPasswordBtn) toggleConfirmPasswordBtn.disabled = true;
    } else {
      btnSubmit.classList.remove('is-loading');
      btnSubmit.disabled = false;
      if (btnSubmitText) btnSubmitText.textContent = 'Crear cuenta y comenzar prueba';
      if (firstnameInput) firstnameInput.disabled = false;
      if (lastnameInput) lastnameInput.disabled = false;
      if (emailInput) emailInput.disabled = false;
      if (phoneInput) phoneInput.disabled = false;
      if (countrySelect) countrySelect.disabled = false;
      if (roleSelect) roleSelect.disabled = false;
      if (passwordInput) passwordInput.disabled = false;
      if (confirmPasswordInput) confirmPasswordInput.disabled = false;
      if (termsCheckbox) termsCheckbox.disabled = false;
      if (togglePasswordBtn) togglePasswordBtn.disabled = false;
      if (toggleConfirmPasswordBtn) toggleConfirmPasswordBtn.disabled = false;
    }
  };

  /* ==========================================================================
     6. ENVÍO DEL FORMULARIO DE REGISTRO (E1 T1)
     ========================================================================== */
  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    hideAlerts();

    const isFirstnameValid = validateFirstname(true);
    const isLastnameValid = validateLastname(true);
    const isEmailValid = validateEmail(true);
    const isPhoneValid = validatePhone(true);
    const isCountryValid = validateCountry(true);
    const isRoleValid = validateRole(true);
    const isPasswordValid = validatePassword(true);
    const isConfirmValid = validateConfirmPassword(true);
    const isTermsValid = validateTerms(true);

    const isFormValid = isFirstnameValid && isLastnameValid && isEmailValid && isPhoneValid && isCountryValid && isRoleValid && isPasswordValid && isConfirmValid && isTermsValid;

    if (!isFormValid) {
      if (registerAlertError) {
        registerAlertErrorText.textContent = 'Por favor complete todos los campos requeridos correctamente.';
        registerAlertError.hidden = false;
      }
      if (!isFirstnameValid) firstnameInput.focus();
      else if (!isLastnameValid) lastnameInput.focus();
      else if (!isEmailValid) emailInput.focus();
      else if (!isPhoneValid) phoneInput.focus();
      else if (!isCountryValid) countrySelect.focus();
      else if (!isRoleValid && roleSelect) roleSelect.focus();
      else if (!isPasswordValid) passwordInput.focus();
      else if (!isConfirmValid) confirmPasswordInput.focus();
      else if (!isTermsValid) termsCheckbox.focus();
      return;
    }

    setLoadingState(true);

    const firstnameVal = firstnameInput.value.trim();
    const lastnameVal = lastnameInput.value.trim();
    const emailVal = emailInput.value.trim().toLowerCase();
    const phoneVal = phoneInput.value.trim();
    const countryVal = countrySelect.value;
    const roleVal = roleSelect ? roleSelect.value : 'Administrador / Dueño de Rancho';
    const passwordVal = passwordInput.value;

    // Generar código OTP de 6 dígitos para la verificación de correo
    const generatedOtp = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));

    setTimeout(() => {
      try {
        const existingUsers = JSON.parse(localStorage.getItem('registered_users') || '[]');
        const newUser = {
          firstname: firstnameVal,
          lastname: lastnameVal,
          fullname: `${firstnameVal} ${lastnameVal}`,
          email: emailVal,
          phone: phoneVal,
          country: countryVal,
          role: roleVal,
          password: passwordVal,
          isEmailVerified: false,
          verificationCode: generatedOtp,
          registeredAt: new Date().toISOString(),
          trialDays: 10,
          trialExpiresAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString()
        };

        const filtered = existingUsers.filter(u => u.email !== newUser.email);
        filtered.push(newUser);
        localStorage.setItem('registered_users', JSON.stringify(filtered));
        localStorage.setItem('last_registered_email', newUser.email);
        currentRegisteredUser = newUser;
      } catch (err) {
        console.warn('Error al persistir en localStorage:', err);
      }

      setLoadingState(false);

      // Mostrar pantalla interactiva de confirmación de correo (E1 T4)
      if (confirmedEmailDisplay) {
        confirmedEmailDisplay.textContent = emailVal;
      }
      if (simulatedCodeDisplay) {
        simulatedCodeDisplay.textContent = generatedOtp;
      }

      if (registerViewForm) registerViewForm.hidden = true;
      if (registerViewSuccess) registerViewSuccess.hidden = false;
      if (otpEntrySection) otpEntrySection.hidden = false;
      if (otpSuccessSection) otpSuccessSection.hidden = true;

      // Enfocar el primer input OTP
      if (emailOtpInputs[0]) {
        emailOtpInputs[0].focus();
      }
    }, 1000);
  });

  /* ==========================================================================
     7. LÓGICA DE VERIFICACIÓN DE CORREO OTP (E1 T4)
     ========================================================================== */

  // A. Manejo de inputs OTP de 6 dígitos (navegación fluida)
  emailOtpInputs.forEach((input, index) => {
    if (!input) return;

    input.addEventListener('input', (e) => {
      const val = input.value.replace(/\D/g, '');
      input.value = val ? val.slice(-1) : '';
      if (verificationAlertError) verificationAlertError.hidden = true;
      input.classList.remove('has-error');

      if (input.value && index < emailOtpInputs.length - 1) {
        emailOtpInputs[index + 1].focus();
      }
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !input.value && index > 0) {
        emailOtpInputs[index - 1].focus();
      }
    });

    input.addEventListener('paste', (e) => {
      e.preventDefault();
      const pasteData = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6);
      if (pasteData) {
        pasteData.split('').forEach((char, i) => {
          if (emailOtpInputs[i]) {
            emailOtpInputs[i].value = char;
            emailOtpInputs[i].classList.remove('has-error');
          }
        });
        const nextIndex = Math.min(pasteData.length, emailOtpInputs.length - 1);
        emailOtpInputs[nextIndex].focus();
      }
    });
  });

  // B. Botón de Autocompletar Rápido (Simulación)
  if (btnQuickVerify) {
    btnQuickVerify.addEventListener('click', () => {
      const targetCode = currentRegisteredUser?.verificationCode || simulatedCodeDisplay?.textContent || '482915';
      targetCode.split('').forEach((digit, i) => {
        if (emailOtpInputs[i]) {
          emailOtpInputs[i].value = digit;
          emailOtpInputs[i].classList.remove('has-error');
          emailOtpInputs[i].classList.add('is-valid');
        }
      });
      if (verificationAlertError) verificationAlertError.hidden = true;
      if (formVerifyEmail) {
        formVerifyEmail.dispatchEvent(new Event('submit', { cancelable: true }));
      }
    });
  }

  // C. Envío y Validación del Código OTP
  if (formVerifyEmail) {
    formVerifyEmail.addEventListener('submit', (e) => {
      e.preventDefault();
      if (verificationAlertError) verificationAlertError.hidden = true;

      const enteredCode = emailOtpInputs.map(input => (input ? input.value.trim() : '')).join('');

      if (enteredCode.length < 6) {
        if (verificationAlertError) {
          verificationAlertErrorText.textContent = 'Por favor ingrese los 6 dígitos del código de verificación.';
          verificationAlertError.hidden = false;
        }
        emailOtpInputs.forEach(i => i && !i.value && i.classList.add('has-error'));
        return;
      }

      // Obtener el código esperado del usuario o de localStorage
      let expectedCode = currentRegisteredUser ? currentRegisteredUser.verificationCode : null;
      let targetUserEmail = currentRegisteredUser ? currentRegisteredUser.email : localStorage.getItem('last_registered_email');

      try {
        const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
        const found = users.find(u => u.email === targetUserEmail);
        if (found) {
          expectedCode = found.verificationCode || expectedCode;
          currentRegisteredUser = found;
        }
      } catch (err) {}

      // Aceptar código generado o comodín de prueba '123456'
      const isCodeValid = (expectedCode && enteredCode === expectedCode) || enteredCode === '123456' || enteredCode === simulatedCodeDisplay?.textContent;

      if (isCodeValid) {
        // Marcar usuario como verificado en localStorage
        try {
          const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
          const updated = users.map(u => {
            if (u.email === targetUserEmail) {
              return { ...u, isEmailVerified: true };
            }
            return u;
          });
          localStorage.setItem('registered_users', JSON.stringify(updated));
          localStorage.setItem('email_verified_notice', 'true');
        } catch (err) {
          console.warn('Error actualizando estado de verificación:', err);
        }

        // Mostrar estado de éxito y celebración
        if (otpEntrySection) otpEntrySection.hidden = true;
        if (otpSuccessSection) otpSuccessSection.hidden = false;
        if (verifiedRoleDisplay) {
          verifiedRoleDisplay.textContent = currentRegisteredUser?.role || 'Ganadero';
        }
      } else {
        if (verificationAlertError) {
          verificationAlertErrorText.textContent = 'Código incorrecto. Verifique el código ingresado o solicite un reenvío.';
          verificationAlertError.hidden = false;
        }
        emailOtpInputs.forEach(i => {
          if (i) {
            i.classList.add('has-error');
            i.value = '';
          }
        });
        if (emailOtpInputs[0]) emailOtpInputs[0].focus();
      }
    });
  }

  // D. Reenviar Código de Verificación
  if (btnResendVerification) {
    let resendCooldown = false;

    btnResendVerification.addEventListener('click', (e) => {
      e.preventDefault();
      if (resendCooldown) return;

      const newOtp = String(Math.floor(100000 + Math.random() * 900000));
      if (simulatedCodeDisplay) simulatedCodeDisplay.textContent = newOtp;

      let targetUserEmail = currentRegisteredUser ? currentRegisteredUser.email : localStorage.getItem('last_registered_email');
      try {
        const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
        const updated = users.map(u => {
          if (u.email === targetUserEmail) {
            return { ...u, verificationCode: newOtp };
          }
          return u;
        });
        localStorage.setItem('registered_users', JSON.stringify(updated));
        if (currentRegisteredUser) currentRegisteredUser.verificationCode = newOtp;
      } catch (err) {}

      emailOtpInputs.forEach(input => {
        if (input) {
          input.value = '';
          input.classList.remove('has-error');
          input.classList.remove('is-valid');
        }
      });
      if (emailOtpInputs[0]) emailOtpInputs[0].focus();

      // Cooldown de 20s
      resendCooldown = true;
      btnResendVerification.style.opacity = '0.5';
      btnResendVerification.style.cursor = 'not-allowed';
      let secondsLeft = 20;
      if (resendTimerText) resendTimerText.textContent = `(Espera ${secondsLeft}s)`;

      const timer = setInterval(() => {
        secondsLeft--;
        if (secondsLeft > 0) {
          if (resendTimerText) resendTimerText.textContent = `(Espera ${secondsLeft}s)`;
        } else {
          clearInterval(timer);
          resendCooldown = false;
          btnResendVerification.style.opacity = '1';
          btnResendVerification.style.cursor = 'pointer';
          if (resendTimerText) resendTimerText.textContent = '';
        }
      }, 1000);
    });
  }

  /* ==========================================================================
     7. BOTÓN DE AYUDA (?) Y MODALES DE TÉRMINOS
     ========================================================================== */
  if (btnHelp && helpPopover && btnCloseHelp) {
    btnHelp.addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = helpPopover.hidden;
      helpPopover.hidden = !isHidden;
      btnHelp.setAttribute('aria-expanded', String(!isHidden));
    });

    btnCloseHelp.addEventListener('click', (e) => {
      e.stopPropagation();
      helpPopover.hidden = true;
      btnHelp.setAttribute('aria-expanded', 'false');
    });

    document.addEventListener('click', (e) => {
      if (!helpPopover.hidden && !helpPopover.contains(e.target) && e.target !== btnHelp) {
        helpPopover.hidden = true;
        btnHelp.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!helpPopover.hidden) {
          helpPopover.hidden = true;
          btnHelp.setAttribute('aria-expanded', 'false');
        }
        if (actionModal && !actionModal.hidden) {
          actionModal.hidden = true;
        }
      }
    });
  }

  // Modal para Términos y Condiciones
  const openModal = (title, content) => {
    if (!actionModal) return;
    modalTitle.textContent = title;
    modalBody.innerHTML = content;
    actionModal.hidden = false;
  };

  const closeModal = () => {
    if (actionModal) actionModal.hidden = true;
  };

  if (linkTerms) {
    linkTerms.addEventListener('click', (e) => {
      e.preventDefault();
      openModal(
        'Términos y Condiciones del Servicio',
        `<p>Bienvenido al <strong>Sistema de Registro de Ganado</strong>. Al crear su cuenta, usted adquiere acceso a una <strong>prueba gratuita de 10 días</strong> con todas las funciones habilitadas para el control de inventario bovino, pesajes, sanidad y genealogía.</p><br><p>El usuario se compromete al uso adecuado de las herramientas zootécnicas y garantiza la veracidad de la información registrada.</p>`
      );
    });
  }

  if (linkPrivacy) {
    linkPrivacy.addEventListener('click', (e) => {
      e.preventDefault();
      openModal(
        'Política de Privacidad y Protección de Datos',
        `<p>La información de sus hatos, datos de contacto y registros sanitarios son estrictamente confidenciales y están resguardados con altos estándares de seguridad en la nube.</p><br><p>No compartimos su información con terceros sin su consentimiento explícito.</p>`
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
});
