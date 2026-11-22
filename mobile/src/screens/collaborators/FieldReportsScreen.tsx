import { useState } from 'react';
import { Image, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { pickImage } from '../../utils/pick-image';
import { Camera, Pencil } from 'lucide-react-native';
import { RecordEditModal } from '../../components/forms/RecordEditModal';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { fieldReportsApi } from '../../controllers/field-reports.controller';
import { getFormError } from '../../models/api-error.model';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, formatDate } from '../../utils/format';
import { spacing, radius } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

export function FieldReportsScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [description, setDescription] = useState('');
  const [imageData, setImageData] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [editingReport, setEditingReport] = useState<Record<string, unknown> | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const canWrite = user?.role === 'FIELD_COLLABORATOR';
  const ranchId = data ? num(data.context?.ranchId) : 0;

  const pickReportImage = async () => {
    const picked = await pickImage();
    if (!picked) return;
    if ('error' in picked) setNotice({ kind: 'error', message: picked.error });
    else setImageData(picked.dataUrl);
  };

  const submit = async () => {
    if (!token) return;
    if (description.trim().length < 3) {
      setNotice({ kind: 'error', message: 'Describe brevemente la novedad.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const result = await fieldReportsApi.create(token, {
        ranchId,
        description: description.trim(),
        imageData,
      });
      setNotice({ kind: 'success', message: result.message });
      setDescription('');
      setImageData(undefined);
      reload();
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setSaving(false);
    }
  };

  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            {canWrite && (
              <Card style={{ gap: spacing.s3 }}>
                <Text style={typography.h2}>Nuevo reporte</Text>
                {notice && <Notice kind={notice.kind} message={notice.message} />}
                <TextField
                  label="Descripción"
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Ej.: Las vacas 1 y 2 están en la zona norte y se encuentran en buen estado."
                  multiline
                  numberOfLines={5}
                />
                <Pressable style={styles.photoButton} onPress={pickReportImage}>
                  <Camera size={18} color={colors.green700} />
                  <Text style={styles.photoButtonText}>
                    {imageData ? 'Cambiar fotografía' : 'Agregar fotografía'}
                  </Text>
                </Pressable>
                {imageData && (
                  <Image source={{ uri: imageData }} style={styles.preview} resizeMode="cover" />
                )}
                <Button
                  label={saving ? 'Enviando…' : 'Enviar reporte'}
                  onPress={submit}
                  disabled={saving}
                />
              </Card>
            )}

            <Card style={{ gap: spacing.s3 }}>
              <Text style={typography.h2}>Historial del rancho</Text>
              {data.fieldReports.length ? (
                data.fieldReports.map((report) => (
                  <View key={text(report.id)} style={styles.reportItem}>
                    {Boolean(report.imageData) && (
                      <Image
                        source={{ uri: text(report.imageData) }}
                        style={styles.preview}
                        resizeMode="cover"
                      />
                    )}
                    <Text style={styles.reportAuthor}>{text(report.author)}</Text>
                    <Text style={styles.reportMeta}>{formatDate(report.createdAt)}</Text>
                    <Text style={styles.reportBody}>{text(report.description)}</Text>
                    {canWrite && num(report.createdBy) === user?.id && (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={Pencil}
                        label="Editar reporte"
                        onPress={() => setEditingReport(report)}
                      />
                    )}
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>Todavía no hay reportes de campo.</Text>
              )}
            </Card>
          </ScrollView>
        )}
      </AsyncState>
      <RecordEditModal
        visible={Boolean(editingReport)}
        title="Editar reporte"
        path={`records/fieldReports/${text(editingReport?.id)}`}
        ranchId={num(data?.context?.ranchId)}
        fields={[
          {
            name: 'description',
            label: 'Descripción',
            required: true,
            type: 'multiline',
            value: text(editingReport?.description, ''),
          },
        ]}
        onClose={() => setEditingReport(null)}
        onSaved={reload}
      />
    </View>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    photoButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s2,
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.s3,
      justifyContent: 'center',
    },
    photoButtonText: { color: colors.green700, fontWeight: '700' },
    preview: {
      width: '100%',
      height: 180,
      borderRadius: radius.sm,
      backgroundColor: colors.surfaceMuted,
    },
    reportItem: {
      gap: spacing.s1,
      paddingTop: spacing.s2,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    reportAuthor: { fontSize: 14, fontWeight: '700', color: colors.text },
    reportMeta: { fontSize: 12, color: colors.muted },
    reportBody: { fontSize: 14, color: colors.text },
    emptyText: { color: colors.muted, fontSize: 14 },
  });
