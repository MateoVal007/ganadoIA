import { useState } from 'react';
import { ScrollView, Text, View, StyleSheet, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { TextField } from '../../components/ui/TextField';
import { Button } from '../../components/ui/Button';
import { countries, type CountryCode } from '../../services/commerce/commerce.api';
import { spacing, radius } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ route, navigation }: Props) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { planName } = route.params;
  const [countryCode, setCountryCode] = useState<CountryCode>('BO');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const country = countries.find((item) => item.code === countryCode)!;

  const continueToPayment = () => {
    navigation.navigate('Payment', {
      planName,
      buyer: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: `${country.dialCode}${phone.replace(/\D/g, '')}`,
        country: country.name,
      },
    });
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={typography.h1}>Crear cuenta</Text>
      <Text style={[typography.body, { color: colors.muted }]}>
        Plan {planName} · 20 días de prueba gratis. Serás el propietario administrador de tu primer
        rancho.
      </Text>
      <TextField
        label="Nombre"
        value={firstName}
        onChangeText={setFirstName}
        autoCapitalize="words"
      />
      <TextField
        label="Apellido"
        value={lastName}
        onChangeText={setLastName}
        autoCapitalize="words"
      />
      <TextField
        label="Correo"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <View style={{ gap: spacing.s1 }}>
        <Text style={styles.label}>País</Text>
        <View style={styles.chipRow}>
          {countries.map((item) => (
            <Pressable
              key={item.code}
              onPress={() => setCountryCode(item.code)}
              style={[styles.chip, item.code === countryCode && styles.chipActive]}
            >
              <Text style={item.code === countryCode ? styles.chipTextActive : styles.chipText}>
                {item.name}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <TextField
        label={`Teléfono (${country.dialCode})`}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      <Button label="Continuar al pago" onPress={continueToPayment} />
    </ScrollView>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.authContent },
    label: { fontSize: 14, fontWeight: '600', color: colors.text },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
    chip: {
      minHeight: 44,
      paddingHorizontal: spacing.s3,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: 'center',
    },
    chipActive: { backgroundColor: colors.green600, borderColor: colors.green600 },
    chipText: { color: colors.text, fontWeight: '600' },
    chipTextActive: { color: colors.onPrimary, fontWeight: '700' },
  });
