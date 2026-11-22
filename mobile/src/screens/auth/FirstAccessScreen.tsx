import { useState } from 'react';
import { ScrollView, Text, StyleSheet } from 'react-native';
import { TextField } from '../../components/ui/TextField';
import { PasswordField } from '../../components/ui/PasswordField';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { authApi } from '../../controllers/auth.controller';
import { getFormError } from '../../models/api-error.model';
import { useAuth } from '../../context/AuthContext';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

export function FirstAccessScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { user, token, updateUser, login } = useAuth();
  const [code, setCode] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (!user || !token) return null;

  const verifyEmail = async () => {
    setError('');
    try {
      const result = await authApi.verifyEmail(user.email, code);
      setMessage(result.message);
      await updateUser({ ...user, emailVerified: true });
    } catch (caught) {
      setError(getFormError(caught));
    }
  };

  const resendCode = async () => {
    setError('');
    try {
      setMessage((await authApi.resendEmailVerification(user.email)).message);
    } catch (caught) {
      setError(getFormError(caught));
    }
  };

  const changePassword = async () => {
    setError('');
    if (newPassword !== confirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    try {
      await authApi.changePassword(token, currentPassword, newPassword);
      await login(token, { ...user, mustChangePassword: false });
    } catch (caught) {
      setError(getFormError(caught));
    }
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={typography.eyebrow}>GANADOIA · PRIMER ACCESO</Text>
      <Text style={typography.h1}>Protege tu cuenta</Text>
      <Text style={[typography.body, { color: colors.muted }]}>
        Completa estos pasos solamente en tu primer ingreso.
      </Text>
      {message ? <Notice kind="success" message={message} /> : null}
      {error ? <Notice kind="error" message={error} /> : null}

      {!user.emailVerified ? (
        <>
          <Text style={typography.h2}>1. Verifica tu correo</Text>
          <Text style={[typography.body, { color: colors.muted }]}>
            Escribe el código de 6 dígitos que enviamos a {user.email}.
          </Text>
          <TextField
            label="Código de verificación"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            maxLength={6}
          />
          <Button label="Verificar correo" onPress={verifyEmail} />
          <Button label="Reenviar código" variant="secondary" onPress={resendCode} />
        </>
      ) : (
        <>
          <Text style={typography.h2}>2. Crea tu contraseña personal</Text>
          <PasswordField
            label="Contraseña temporal"
            value={currentPassword}
            onChangeText={setCurrentPassword}
          />
          <PasswordField
            label="Contraseña nueva"
            value={newPassword}
            onChangeText={setNewPassword}
          />
          <Text style={styles.help}>Mínimo 8 caracteres, con mayúscula, minúscula y número.</Text>
          <PasswordField
            label="Confirmar contraseña nueva"
            value={confirmation}
            onChangeText={setConfirmation}
          />
          <Button label="Guardar y continuar" onPress={changePassword} />
        </>
      )}
    </ScrollView>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.authContent },
    help: { fontSize: 13, color: colors.muted },
  });
