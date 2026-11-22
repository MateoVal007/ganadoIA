import { RefreshControl, ScrollView, Text, View, StyleSheet } from 'react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { ownerApi } from '../../controllers/owner.controller';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AsyncState } from '../../components/ui/AsyncState';
import { MetricTile } from '../../components/ui/MetricTile';
import { RanchEvolutionChart } from '../../components/charts/RanchEvolutionChart';
import { Bell, Map, Stethoscope, Tag } from 'lucide-react-native';
import { text, num } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

export function DashboardScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();

  const respondInvitation = async (id: number, accept: boolean) => {
    if (!token) return;
    await ownerApi.respondInvitation(token, id, accept);
    reload();
  };

  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
    >
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <>
            {data.pendingInvitations.length > 0 && (
              <Card>
                <Text style={typography.h2}>Invitaciones pendientes</Text>
                <Text style={[typography.body, { color: colors.muted }]}>
                  Confirma si deseas participar en estos ranchos.
                </Text>
                {data.pendingInvitations.map((invitation) => (
                  <View key={text(invitation.id)} style={styles.invitationRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.invitationTitle}>{text(invitation.ranchName)}</Text>
                      <Text style={styles.invitationSubtitle}>
                        {text(invitation.organizationName)} · {text(invitation.role)}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: spacing.s2 }}>
                      <Button
                        label="Rechazar"
                        variant="secondary"
                        onPress={() => respondInvitation(num(invitation.id), false)}
                      />
                      <Button
                        label="Aceptar invitación"
                        onPress={() => respondInvitation(num(invitation.id), true)}
                      />
                    </View>
                  </View>
                ))}
              </Card>
            )}

            <View style={styles.metrics}>
              <MetricTile label="Total animales" icon={Tag} value={data.animals.length} />
              <MetricTile
                label="En tratamiento"
                icon={Stethoscope}
                value={data.treatments.filter((t) => t.status === 'ACTIVE').length}
              />
              <MetricTile label="Zonas activas" icon={Map} value={data.zones.length} />
              <MetricTile
                label="Alertas sin leer"
                icon={Bell}
                value={data.notifications.filter((n) => !n.isRead).length}
              />
            </View>

            {user && <RanchEvolutionChart data={data} role={user.role} />}

            <Card>
              <Text style={typography.h2}>Animales recientes</Text>
              {data.animals.length ? (
                data.animals.slice(0, 5).map((a) => (
                  <View key={text(a.id)} style={styles.listRow}>
                    <Text style={styles.listPrimary}>
                      {text(a.code)} · {text(a.earTag)}
                    </Text>
                    <Text style={styles.listSecondary}>
                      {text(a.breed)} · {text(a.weight, '0')} kg · {text(a.zone)}
                    </Text>
                    <Text style={styles.listSecondary}>
                      Alimentación: {text(a.feedingPlan, 'Sin plan')}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={[typography.body, { color: colors.muted }]}>
                  Todavía no hay animales registrados.
                </Text>
              )}
            </Card>

            <Card>
              <Text style={typography.h2}>Alertas recientes</Text>
              {data.notifications.length ? (
                data.notifications.slice(0, 5).map((n) => (
                  <View key={text(n.id)} style={styles.listRow}>
                    <Text style={styles.listPrimary}>{text(n.title)}</Text>
                    <Text style={styles.listSecondary}>{text(n.body)}</Text>
                  </View>
                ))
              ) : (
                <Text style={[typography.body, { color: colors.muted }]}>
                  No existen alertas registradas.
                </Text>
              )}
            </Card>
          </>
        )}
      </AsyncState>
    </ScrollView>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    invitationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s3,
      paddingVertical: spacing.s3,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    invitationTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
    invitationSubtitle: { fontSize: 13, color: colors.muted },
    metrics: { ...ui.metrics, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s3 },
    listRow: {
      ...ui.listRow,
      paddingVertical: spacing.s2,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    listPrimary: ui.listPrimary,
    listSecondary: ui.listSecondary,
  });
