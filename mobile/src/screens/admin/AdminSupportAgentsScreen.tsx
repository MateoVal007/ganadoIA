import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { useAdminData } from '../../context/AdminDataContext';
import { useAuth } from '../../context/AuthContext';
import { adminApi } from '../../controllers/admin.controller';
import { getFormError } from '../../models/api-error.model';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { PasswordField } from '../../components/ui/PasswordField';
import { Badge } from '../../components/ui/Badge';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

export function AdminSupportAgentsScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useAdminData();
  const { token } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  const openCreate = () => {
    setFirstName('');
    setLastName('');
    setEmail('');
    setPassword('');
    setNotice(null);
    setModalOpen(true);
  };

  const submit = async () => {
    if (!token) return;
    if (
      firstName.trim().length < 2 ||
      lastName.trim().length < 2 ||
      !email.trim() ||
      password.length < 8
    ) {
      setNotice({
        kind: 'error',
        message: 'Completa todos los campos (contraseña mín. 8 caracteres).',
      });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const result = await adminApi.createSupportAgent(token, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
      });
      setNotice({ kind: 'success', message: result.message });
      reload();
      setTimeout(() => setModalOpen(false), 800);
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            {data.supportAgents.length ? (
              data.supportAgents.map((a, index) => (
                <Card key={index} style={{ gap: spacing.s1 }}>
                  <View style={styles.row}>
                    <Text style={styles.primary}>{text(a.name)}</Text>
                    <Badge>{a.active ? 'ACTIVE' : 'INACTIVE'}</Badge>
                  </View>
                  <Text style={styles.meta}>{text(a.email)}</Text>
                  <Text style={styles.meta}>{text(a.activeCases, '0')} casos activos</Text>
                </Card>
              ))
            ) : (
              <Text style={styles.meta}>Sin agentes de soporte registrados.</Text>
            )}
          </ScrollView>
        )}
        <View style={styles.fabWrap}>
          <Button label="Crear cuenta de soporte" onPress={openCreate} />
        </View>
      </AsyncState>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.row}>
            <Text style={typography.h1}>Nueva cuenta de soporte</Text>
            <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          {notice && <Notice kind={notice.kind} message={notice.message} />}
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
          <PasswordField label="Contraseña temporal" value={password} onChangeText={setPassword} />
          <Button label={saving ? 'Creando…' : 'Crear agente'} onPress={submit} disabled={saving} />
        </ScrollView>
      </Modal>
    </View>
  );
}

const makeStyles = ({ colors, ui, bottomInset }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    primary: { fontSize: 15, fontWeight: '700', color: colors.text },
    meta: { fontSize: 13, color: colors.muted },
    fabWrap: {
      position: 'absolute',
      bottom: spacing.s4 + bottomInset,
      left: spacing.s4,
      right: spacing.s4,
    },
    modalPage: ui.modalPage,
    modalContent: ui.modalContent,
  });
