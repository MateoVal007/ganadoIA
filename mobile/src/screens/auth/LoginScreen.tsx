import { useEffect, useState } from 'react';
import { ScrollView, Text, View, StyleSheet, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { TextField } from '../../components/ui/TextField';
import { PasswordField } from '../../components/ui/PasswordField';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { BrandMark } from '../../components/ui/BrandMark';
import { authApi } from '../../services/auth/auth.api';
import { getFormError } from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { colors, spacing } from '../../theme/tokens';
import { ui } from '../../theme/ui';
import { typography } from '../../theme/typography';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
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
      contentContainerStyle={styles.content}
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
        <Pressable onPress={() => navigation.navigate('Plans')} hitSlop={8} accessibilityRole="link">
          <Text style={styles.link}>Regístrate</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: ui.page,
  content: { ...ui.authContent },
  intro: { gap: spacing.s2, marginTop: spacing.s4, marginBottom: spacing.s2 },
  forgot: { alignSelf: 'flex-end', marginTop: -spacing.s1 },
  link: { color: colors.green700, fontWeight: '600', fontSize: 14 },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: spacing.s2 },
});