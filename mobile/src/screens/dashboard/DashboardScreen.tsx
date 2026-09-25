import { RefreshControl, ScrollView, Text, View, StyleSheet, Pressable } from 'react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { ownerApi } from '../../services/owner/owner.api';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num } from '../../utils/format';
import { colors, spacing, radius } from '../../theme/tokens';
import { typography } from '../../theme/typography';

export function DashboardScreen() {
  const { data, loading, error, reload, selectRanch } = useOwnerData();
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
                        label="Aceptar"
                        onPress={() => respondInvitation(num(invitation.id), true)}
                      />
                    </View>
                  </View>
                ))}
              </Card>
            )}

            {user && user.role !== 'RANCH_OWNER' && user.role !== 'CO_OWNER' && (
              <Card>
                <Text style={typography.h2}>Ranchos asignados</Text>
                <Text style={[typography.body, { color: colors.muted }]}>
                  Selecciona el rancho en el que deseas trabajar.
                </Text>
                <View style={styles.ranchGrid}>
                  {data.ranches.map((ranch) => (
                    <Pressable
                      key={text(ranch.ranchId)}
                      style={styles.ranchCard}
                      onPress={() => selectRanch(num(ranch.ranchId))}
                    >
                      <Text style={styles.ranchName}>{text(ranch.ranchName)}</Text>
                      <Text style={styles.ranchMeta}>{text(ranch.organizationName)}</Text>
                      <Text style={styles.ranchMeta}>
                        {text(ranch.city)} · {text(ranch.country)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </Card>
            )}

            <View style={styles.metrics}>
              <MetricTile label="TOTAL ANIMALES" value={String(data.animals.length)} />
              <MetricTile
                label="EN TRATAMIENTO"
                value={String(data.treatments.filter((t) => t.status === 'ACTIVE').length)}
              />
              <MetricTile label="ZONAS ACTIVAS" value={String(data.zones.length)} />
              <MetricTile
                label="ALERTAS SIN LEER"
                value={String(data.notifications.filter((n) => !n.isRead).length)}
              />
            </View>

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

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <Card style={styles.metricCard}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s5, gap: spacing.s4 },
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
  ranchGrid: { gap: spacing.s3, marginTop: spacing.s3 },
  ranchCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.s4,
    gap: 2,
  },
  ranchName: { fontSize: 16, fontWeight: '700', color: colors.text },
  ranchMeta: { fontSize: 13, color: colors.muted },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s3 },
  metricCard: { flexBasis: '47%', flexGrow: 1 },
  metricLabel: { fontSize: 12, fontWeight: '700', color: colors.muted, letterSpacing: 0.6 },
  metricValue: { fontSize: 26, fontWeight: '700', color: colors.green700, marginTop: spacing.s1 },
  listRow: { paddingVertical: spacing.s2, borderTopWidth: 1, borderTopColor: colors.border },
  listPrimary: { fontSize: 15, fontWeight: '700', color: colors.text },
  listSecondary: { fontSize: 13, color: colors.muted },
});
