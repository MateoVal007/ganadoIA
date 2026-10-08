import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { UserRound } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { ownerApi } from '../../services/owner/owner.api';
import { authApi } from '../../services/auth/auth.api';
import { getFormError } from '../../services/api/client';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { PasswordField } from '../../components/ui/PasswordField';
import { Notice } from '../../components/ui/Notice';
import { pickImage, recoverPendingImage } from '../../utils/pick-image';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

const countries = ['Bolivia', 'Argentina', 'México', 'Chile'];

export function ProfileScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { user, token, updateUser } = useAuth();
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [country, setCountry] = useState(user?.country ?? 'Bolivia');
  const [profileImageData, setProfileImageData] = useState(user?.profileImageData ?? '');
  const scroll = useRef<ScrollView>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  // Recupera la foto si Android cerró la app mientras estaba abierta la galería.
  useEffect(() => {
    void recoverPendingImage().then((picked) => {
      if (picked && 'dataUrl' in picked) setProfileImageData(picked.dataUrl);
    });
  }, []);

  if (!user || !token) return null;

  const applyPick = (picked: Awaited<ReturnType<typeof pickImage>>) => {
    if (!picked) return;
    if ('error' in picked) setNotice({ kind: 'error', message: picked.error });
    else {
      setProfileImageData(picked.dataUrl);
      setNotice({
        kind: 'success',
        message: 'Foto seleccionada. Toca «Guardar cambios» para aplicarla en tu cuenta.',
      });
    }
  };
  const pickPhoto = async () => applyPick(await pickImage({ square: true }));

  const submitProfile = async () => {
    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      setNotice({ kind: 'error', message: 'Nombre y apellido deben tener al menos 2 caracteres.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    const input = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone.trim() || undefined,
      country,
      profileImageData: profileImageData || undefined,
    };
    try {
      const result = await ownerApi.updateProfile(token, input);
      await updateUser({ ...user, ...input });
      setNotice({ kind: 'success', message: result.message });
      scroll.current?.scrollTo({ y: 0, animated: true });
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
      scroll.current?.scrollTo({ y: 0, animated: true });
    } finally {
      setSaving(false);
    }
  };

  const submitPassword = async () => {
    if (newPassword !== confirmation) {
      setPasswordNotice({
        kind: 'error',
        message: 'La confirmación no coincide con la nueva contraseña.',
      });
      return;
    }
    setChangingPassword(true);
    setPasswordNotice(null);
    try {
      const result = await authApi.changePassword(token, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      setPasswordNotice({ kind: 'success', message: result.message });
    } catch (caught) {
      setPasswordNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <ScrollView ref={scroll} style={styles.page} contentContainerStyle={styles.content}>
      <Card style={{ gap: spacing.s3 }}>
        <Text style={typography.h2}>Información personal</Text>
        <Text style={[typography.body, { color: colors.muted }]}>
          Actualiza los datos visibles de tu cuenta.
        </Text>
        {notice && <Notice kind={notice.kind} message={notice.message} />}

        <Pressable style={styles.avatarPicker} onPress={pickPhoto}>
          {profileImageData ? (
            <Image source={{ uri: profileImageData }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarFallback}>
              <UserRound size={28} color={colors.green700} />
            </View>
          )}
          <Text style={styles.avatarLabel}>Cambiar foto de perfil</Text>
        </Pressable>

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
          label="Teléfono"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <View style={{ gap: spacing.s1 }}>
          <Text style={styles.label}>País</Text>
          <View style={styles.chipRow}>
            {countries.map((item) => (
              <Pressable
                key={item}
                onPress={() => setCountry(item)}
                style={[styles.chip, country === item && styles.chipActive]}
              >
                <Text style={country === item ? styles.chipTextActive : styles.chipText}>
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <TextField label="Correo electrónico" value={user.email} editable={false} />

        <Button
          label={saving ? 'Guardando…' : 'Guardar cambios'}
          onPress={submitProfile}
          disabled={saving}
        />
      </Card>

      <Card style={{ gap: spacing.s3 }}>
        <Text style={typography.h2}>Cambiar contraseña</Text>
        <Text style={[typography.body, { color: colors.muted }]}>
          Confirma tu contraseña actual antes de establecer una nueva.
        </Text>
        {passwordNotice && <Notice kind={passwordNotice.kind} message={passwordNotice.message} />}
        <PasswordField
          label="Contraseña actual"
          value={currentPassword}
          onChangeText={setCurrentPassword}
        />
        <PasswordField label="Nueva contraseña" value={newPassword} onChangeText={setNewPassword} />
        <PasswordField
          label="Confirmar nueva contraseña"
          value={confirmation}
          onChangeText={setConfirmation}
        />
        <Button
          label={changingPassword ? 'Actualizando…' : 'Actualizar contraseña'}
          onPress={submitPassword}
          disabled={changingPassword}
        />
      </Card>
    </ScrollView>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    avatarPicker: { flexDirection: 'row', alignItems: 'center', gap: spacing.s3 },
    avatarImage: { width: 56, height: 56, borderRadius: 28 },
    avatarFallback: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.green100,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarLabel: { color: colors.green700, fontWeight: '700' },
    label: { fontSize: 14, fontWeight: '600', color: colors.text },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
    chip: {
      minHeight: 44,
      paddingHorizontal: spacing.s3,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: 'center',
    },
    chipActive: { backgroundColor: colors.green600, borderColor: colors.green600 },
    chipText: { color: colors.text, fontWeight: '600' },
    chipTextActive: { color: colors.onPrimary, fontWeight: '700' },
  });
