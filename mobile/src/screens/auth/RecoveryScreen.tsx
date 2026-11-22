import { useState } from 'react';
import { ScrollView, Text, StyleSheet, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { TextField } from '../../components/ui/TextField';
import { PasswordField } from '../../components/ui/PasswordField';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { authApi } from '../../controllers/auth.controller';
import { getFormError } from '../../models/api-error.model';

import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Recovery'>;
type Step = 'email' | 'code' | 'password' | 'done';

export function RecoveryScreen({ navigation }: Props) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const keyboard = useKeyboardHeight();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    try {
      if (step === 'email') {
        const result = await authApi.requestPasswordReset(email.trim());
        setMessage(result.message);
        setStep('code');
      } else if (step === 'code') {
        const result = await authApi.verifyPasswordReset(email.trim(), code);
        setResetToken(result.resetToken);
        setMessage('Identidad confirmada. Define una contraseña nueva.');
        setStep('password');
      } else if (step === 'password') {
        if (password !== confirmation) {
          setError('Las contraseñas no coinciden.');
          return;
        }
        const result = await authApi.resetPassword(resetToken, password);
        setMessage(result.message);
        setStep('done');
      }
    } catch (caught) {
      setError(getFormError(caught));
    }
  };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, { paddingBottom: spacing.s5 + keyboard }]}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={typography.h1}>Recuperar contraseña</Text>
      <Text style={[typography.body, { color: colors.muted }]}>
        Validaremos tu identidad antes de permitir el cambio.
      </Text>
      {message ? <Notice kind="success" message={message} /> : null}
      {error ? <Notice kind="error" message={error} /> : null}
      {step === 'email' && (
        <TextField
          label="Correo electrónico"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
      )}
      {step === 'code' && (
        <TextField
          label="Código de 6 dígitos"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          maxLength={6}
        />
      )}
      {step === 'password' && (
        <>
          <PasswordField label="Contraseña nueva" value={password} onChangeText={setPassword} />
          <PasswordField
            label="Confirmar contraseña"
            value={confirmation}
            onChangeText={setConfirmation}
          />
        </>
      )}
      {step !== 'done' && <Button label="Continuar" onPress={submit} />}
      {step === 'done' && (
        <Button label="Ir a iniciar sesión" onPress={() => navigation.navigate('Login')} />
      )}
      <Pressable onPress={() => navigation.navigate('Login')}>
        <Text style={styles.link}>Volver al inicio de sesión</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    // Centrado verticalmente; si el contenido no cabe (teclado abierto) se desplaza.
    content: { ...ui.authContent, flexGrow: 1, justifyContent: 'center' },
    link: { color: colors.green700, fontWeight: '700', textAlign: 'center' },
  });
