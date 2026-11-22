import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { UserMinus, X } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { type CollaboratorRole } from '../../models/collaborators.model';
import { collaboratorsApi } from '../../controllers/collaborators.controller';
import { getFormError } from '../../models/api-error.model';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Badge } from '../../components/ui/Badge';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, formatDate } from '../../utils/format';
import { spacing, radius } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { Alert } from '../../components/ui/AppAlert';

const roles: Array<{ value: CollaboratorRole; label: string }> = [
  { value: 'CO_OWNER', label: 'Co-Propietario' },
  { value: 'VETERINARIAN', label: 'Veterinario' },
  { value: 'FIELD_COLLABORATOR', label: 'Colaborador de campo' },
  { value: 'PARTNER', label: 'Socio' },
];

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('')
      .toUpperCase() || '?'
  );
}

export function CollaboratorsScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<CollaboratorRole>('FIELD_COLLABORATOR');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const canInvite = user?.role === 'RANCH_OWNER';

  const openInvite = () => {
    setEmail('');
    setRole('FIELD_COLLABORATOR');
    setNotice(null);
    setModalOpen(true);
  };

  const submitInvite = async () => {
    if (!token) return;
    if (!email.trim()) {
      setNotice({ kind: 'error', message: 'Ingresa un correo electrónico.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const result = await collaboratorsApi.invite(token, email.trim(), role);
      setNotice({ kind: 'success', message: result.message });
      setEmail('');
      reload();
      setTimeout(() => setModalOpen(false), 800);
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setSaving(false);
    }
  };

  const removeMember = async (id: number) => {
    if (!token) return;
    try {
      const result = await collaboratorsApi.remove(token, id);
      Alert.alert('Listo', result.message);
      reload();
    } catch (caught) {
      Alert.alert('Error', getFormError(caught));
    }
  };

  const confirmRemove = (collaborator: Record<string, unknown>) => {
    const name = text(collaborator.name);
    const pending = text(collaborator.status) === 'INVITED';
    Alert.alert(
      pending ? 'Cancelar invitación' : 'Expulsar miembro',
      pending
        ? `¿Deseas cancelar la invitación de ${name}? La invitación quedará anulada y el espacio volverá a estar disponible.`
        : `¿Deseas expulsar a ${name} del rancho? Se revocarán sus accesos y el espacio volverá a estar disponible para una nueva invitación.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Continuar',
          onPress: () =>
            Alert.alert(
              'Confirmación final',
              pending
                ? `¿Confirmas definitivamente la cancelación de la invitación de ${name}?`
                : `¿Confirmas definitivamente la expulsión de ${name}?`,
              [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: pending ? 'Sí, cancelar invitación' : 'Sí, expulsar',
                  style: 'destructive',
                  onPress: () => removeMember(num(collaborator.id)),
                },
              ],
            ),
        },
      ],
    );
  };

  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            {data.collaborators.length ? (
              data.collaborators.map((c) => (
                <Card key={text(c.id)} style={styles.memberCard}>
                  <View style={styles.memberHeader}>
                    {/* Foto de perfil guardada (base64); si no tiene, sus iniciales. */}
                    {typeof c.profileImageData === 'string' && c.profileImageData.trim() ? (
                      <Image
                        source={{ uri: c.profileImageData.trim() }}
                        style={styles.avatarImage}
                        accessibilityLabel={`Foto de perfil de ${text(c.name)}`}
                      />
                    ) : (
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>{initials(text(c.name))}</Text>
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.memberName}>{text(c.name)}</Text>
                      <Text style={styles.memberMeta}>{text(c.email)}</Text>
                    </View>
                    <Badge>{text(c.status)}</Badge>
                  </View>
                  <Text style={styles.memberMeta}>
                    {text(c.role)} · Última actualización: {formatDate(c.lastAccess)}
                  </Text>
                  {canInvite && text(c.role) !== 'Propietario' && (
                    <Pressable style={styles.removeButton} onPress={() => confirmRemove(c)}>
                      <UserMinus size={16} color={colors.danger} />
                      <Text style={styles.removeButtonText}>
                        {text(c.status) === 'INVITED' ? 'Cancelar invitación' : 'Expulsar'}
                      </Text>
                    </Pressable>
                  )}
                </Card>
              ))
            ) : (
              <Text style={styles.emptyText}>No hay colaboradores registrados.</Text>
            )}
          </ScrollView>
        )}

        {canInvite && (
          <View style={styles.fabWrap}>
            <Button label="Invitar colaborador" onPress={openInvite} />
          </View>
        )}
      </AsyncState>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={typography.h1}>Invitar colaborador</Text>
            <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          <Text style={[typography.body, { color: colors.muted }]}>
            Enviaremos el acceso al correo indicado.
          </Text>
          {notice && <Notice kind={notice.kind} message={notice.message} />}
          <TextField
            label="Correo electrónico"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>Rol en el sistema</Text>
            <View style={styles.chipRow}>
              {roles.map((item) => (
                <Pressable
                  key={item.value}
                  onPress={() => setRole(item.value)}
                  style={[styles.chip, role === item.value && styles.chipActive]}
                >
                  <Text style={role === item.value ? styles.chipTextActive : styles.chipText}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Text style={[typography.body, { color: colors.muted }]}>
            Si la persona ya tiene una cuenta, conservará el mismo rol en todos los ranchos.
          </Text>
          <Button
            label={saving ? 'Enviando…' : 'Enviar invitación'}
            onPress={submitInvite}
            disabled={saving}
          />
        </ScrollView>
      </Modal>
    </View>
  );
}

const makeStyles = ({ colors, ui, bottomInset }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    memberCard: { gap: spacing.s2 },
    memberHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.s3 },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.green100,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { color: colors.green800, fontWeight: '700' },
    avatarImage: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.green100 },
    memberName: { fontSize: 15, fontWeight: '700', color: colors.text },
    memberMeta: { fontSize: 13, color: colors.muted },
    removeButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.s1, minHeight: 40 },
    removeButtonText: { color: colors.danger, fontWeight: '700', fontSize: 14 },
    emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
    fabWrap: {
      position: 'absolute',
      bottom: spacing.s4 + bottomInset,
      left: spacing.s4,
      right: spacing.s4,
    },
    modalPage: ui.modalPage,
    modalContent: ui.modalContent,
    modalHeader: {
      ...ui.modalHeader,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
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
