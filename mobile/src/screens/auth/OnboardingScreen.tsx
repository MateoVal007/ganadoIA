import { useState } from 'react';
import { ScrollView, Text, StyleSheet, View, Pressable } from 'react-native';
import { TextField } from '../../components/ui/TextField';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { authApi } from '../../services/auth/auth.api';
import { getFormError } from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { colors, spacing, radius } from '../../theme/tokens';
import { typography } from '../../theme/typography';

const productionTypes = ['Cría', 'Leche', 'Engorde', 'Doble propósito', 'Mixto', 'Otro'];
const countries = ['Bolivia', 'Argentina', 'México', 'Chile'];

export function OnboardingScreen() {
  const { token, user, updateUser } = useAuth();
  const [organizationName, setOrganizationName] = useState('');
  const [ranchName, setRanchName] = useState('');
  const [country, setCountry] = useState('Bolivia');
  const [department, setDepartment] = useState('');
  const [city, setCity] = useState('');
  const [productionType, setProductionType] = useState('Engorde');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!token || !user) return null;

  const finish = async () => {
    setError('');
    setLoading(true);
    try {
      await authApi.completeOnboarding(token, {
        organizationName,
        ranchName,
        country,
        department,
        city,
        productionType,
        planCode: 'STANDARD',
        zones: [],
        animals: [],
        collaborators: [],
      });
      await updateUser({ ...user, onboardingCompleted: true });
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={typography.eyebrow}>GANADOIA · CONFIGURACIÓN INICIAL</Text>
      <Text style={typography.h1}>Crea tu primer rancho</Text>
      <Text style={[typography.body, { color: colors.muted }]}>
        Podrás agregar zonas, animales y colaboradores después, desde el panel principal.
      </Text>
      {error ? <Notice kind="error" message={error} /> : null}
      <TextField
        label="Nombre de la empresa ganadera"
        value={organizationName}
        onChangeText={setOrganizationName}
      />
      <TextField label="Nombre del rancho" value={ranchName} onChangeText={setRanchName} />
      <View style={{ gap: spacing.s1 }}>
        <Text style={styles.label}>País</Text>
        <View style={styles.chipRow}>
          {countries.map((item) => (
            <Pressable
              key={item}
              onPress={() => setCountry(item)}
              style={[styles.chip, country === item && styles.chipActive]}
            >
              <Text style={country === item ? styles.chipTextActive : styles.chipText}>{item}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <TextField label="Departamento" value={department} onChangeText={setDepartment} />
      <TextField label="Ciudad" value={city} onChangeText={setCity} />
      <View style={{ gap: spacing.s1 }}>
        <Text style={styles.label}>Tipo de producción</Text>
        <View style={styles.chipRow}>
          {productionTypes.map((item) => (
            <Pressable
              key={item}
              onPress={() => setProductionType(item)}
              style={[styles.chip, productionType === item && styles.chipActive]}
            >
              <Text style={productionType === item ? styles.chipTextActive : styles.chipText}>
                {item}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Button
        label={loading ? 'Guardando…' : 'Finalizar configuración'}
        onPress={finish}
        disabled={loading}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s5, gap: spacing.s4 },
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
  chipTextActive: { color: '#fff', fontWeight: '700' },
});