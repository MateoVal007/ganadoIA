import { useEffect, useState } from 'react';
import { ScrollView, Text, View, StyleSheet, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { TextField } from '../../components/ui/TextField';
import { PasswordField } from '../../components/ui/PasswordField';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { BrandMark } from '../../components/ui/BrandMark';
import { authApi } from '../../controllers/auth.controller';
import { getFormError } from '../../models/api-error.model';
import { useAuth } from '../../context/AuthContext';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const keyboard = useKeyboardHeight();
  const { login, loginNotice, clearLoginNotice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  // Aviso de una sesión cerrada por suscripción vencida (colaboradores).
  const [error, setError] = useState(loginNotice);
  useEffect(() => {
    if (loginNotice) clearLoginNotice();
    // Solo se muestra una vez, al abrir el login.
  }, []);

  const submit = async () => {
    setError('');
    // Espacios escritos sin querer: el correo se limpia y no se envían campos vacíos.
    if (!email.trim() || !password.trim()) {
      setError('Ingresa tu correo y tu contraseña.');
      return;
    }
    setLoading(true);
    try {
      const result = await authApi.login(email.trim(), password);
      await login(result.accessToken, result.user);
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, { paddingBottom: spacing.s5 + keyboard }]}
      keyboardShouldPersistTaps="handled"
    >
      <BrandMark size={34} />
      <View style={styles.intro}>
        <Text style={typography.display}>Iniciar sesión</Text>
        <Text style={typography.muted}>Accede con el correo asociado a tu cuenta.</Text>
      </View>
      {error ? <Notice kind="error" message={error} /> : null}
      <TextField
        label="Correo electrónico"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <PasswordField label="Contraseña" value={password} onChangeText={setPassword} />
      <Pressable
        onPress={() => navigation.navigate('Recovery')}
        style={styles.forgot}
        hitSlop={8}
        accessibilityRole="link"
      >
        <Text style={styles.link}>¿Olvidaste tu contraseña?</Text>
      </Pressable>
      <Button
        label={loading ? 'Ingresando…' : 'Ingresar'}
        onPress={submit}
        disabled={loading}
        loading={loading}
      />
      <View style={styles.footer}>
        <Text style={typography.muted}>¿No tienes cuenta? </Text>
        <Pressable
          onPress={() => navigation.navigate('Plans')}
          hitSlop={8}
          accessibilityRole="link"
        >
          <Text style={styles.link}>Regístrate</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    // Centrado verticalmente; si el contenido no cabe (teclado abierto) se desplaza.
    content: { ...ui.authContent, flexGrow: 1, justifyContent: 'center' },
    intro: { gap: spacing.s2, marginTop: spacing.s4, marginBottom: spacing.s2 },
    forgot: { alignSelf: 'flex-end', marginTop: -spacing.s1 },
    link: { color: colors.green700, fontWeight: '600', fontSize: 14 },
    footer: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: spacing.s2,
    },
  });
