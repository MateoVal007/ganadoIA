import { useState } from 'react';
import { ScrollView, Text, View, StyleSheet, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { TextField } from '../../components/ui/TextField';
import { PasswordField } from '../../components/ui/PasswordField';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { authApi } from '../../services/auth/auth.api';
import { getFormError } from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { colors, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={typography.h1}>Iniciar sesión</Text>
      <Text style={[typography.body, { color: colors.muted }]}>
        Accede con el correo asociado a tu cuenta.
      </Text>
      {error ? <Notice kind="error" message={error} /> : null}
      <TextField
        label="Correo electrónico"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <PasswordField label="Contraseña" value={password} onChangeText={setPassword} />
      <Pressable onPress={() => navigation.navigate('Recovery')}>
        <Text style={styles.link}>¿Olvidaste tu contraseña?</Text>
      </Pressable>
      <Button label={loading ? 'Ingresando…' : 'Ingresar'} onPress={submit} disabled={loading} />
      <View style={styles.footer}>
        <Text style={[typography.body, { color: colors.muted }]}>¿No tienes cuenta? </Text>
        <Pressable onPress={() => navigation.navigate('Plans')}>
          <Text style={styles.link}>Regístrate</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s5, gap: spacing.s4 },
  link: { color: colors.green700, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'center' },
});