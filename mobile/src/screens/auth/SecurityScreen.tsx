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

export function SecurityScreen() {
  const { typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { token, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (!token) return null;

  const changePassword = async () => {
    setError('');
    setMessage('');
    if (newPassword !== confirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    try {
      setMessage((await authApi.changePassword(token, currentPassword, newPassword)).message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
    } catch (caught) {
      setError(getFormError(caught));
    }
  };

  const requestCode = async () => {
    setError('');
    setMessage('');
    try {
      setMessage((await authApi.requestIdentityCode(token)).message);
    } catch (caught) {
      setError(getFormError(caught));
    }
  };

  const verifyIdentity = async () => {
    setError('');
    try {
      setMessage((await authApi.verifyIdentity(token, code)).message);
    } catch (caught) {
      setError(getFormError(caught));
    }
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={typography.eyebrow}>GANADOIA · SEGURIDAD</Text>
      <Text style={typography.h1}>Seguridad de la cuenta</Text>
      {message ? <Notice kind="success" message={message} /> : null}
      {error ? <Notice kind="error" message={error} /> : null}

      <Text style={typography.h2}>Cambiar contraseña</Text>
      <PasswordField
        label="Contraseña actual"
        value={currentPassword}
        onChangeText={setCurrentPassword}
      />
      <PasswordField label="Contraseña nueva" value={newPassword} onChangeText={setNewPassword} />
      <Text style={styles.help}>Mínimo 8 caracteres, con mayúscula, minúscula y número.</Text>
      <PasswordField
        label="Confirmar contraseña nueva"
        value={confirmation}
        onChangeText={setConfirmation}
      />
      <Button label="Actualizar contraseña" onPress={changePassword} />

      <Text style={typography.h2}>Verificación de identidad</Text>
      <Button label="Solicitar código" variant="secondary" onPress={requestCode} />
      <TextField
        label="Código"
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        maxLength={6}
      />
      <Button label="Verificar identidad" onPress={verifyIdentity} />

      <Button label="Cerrar sesión" variant="secondary" onPress={() => logout()} />
    </ScrollView>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.authContent },
    help: { fontSize: 13, color: colors.muted },
  });
