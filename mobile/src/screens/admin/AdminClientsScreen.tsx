import { useMemo, useState } from 'react';
import { FlatList, Text, View, StyleSheet } from 'react-native';
import { useAdminData } from '../../context/AdminDataContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { TextField } from '../../components/ui/TextField';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num } from '../../utils/format';
import { colors, spacing } from '../../theme/tokens';

export function AdminClientsScreen() {
  const { data, loading, error, reload } = useAdminData();
  const [query, setQuery] = useState('');
  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  const clients = useMemo(() => {
    if (!data) return [];
    return data.clients.filter((c) =>
      [c.owner, c.organization, c.email].some((v) =>
        text(v, '').toLowerCase().includes(query.toLowerCase()),
      ),
    );
  }, [data, query]);

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        <View style={styles.toolbar}>
          <TextField
            label="Buscar"
            value={query}
            onChangeText={setQuery}
            placeholder="Propietario, organización o correo"
          />
        </View>
        <FlatList
          data={clients}
          keyExtractor={(item) => text(item.organizationId)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.emptyText}>Sin clientes que coincidan.</Text>}
          renderItem={({ item: c }) => {
            const limit = num(c.memberLimit);
            const used = num(c.membersUsed);
            const ratio = limit < 0 ? 1 : limit ? Math.min(1, used / limit) : 0;
            return (
              <Card style={styles.card}>
                <View style={styles.header}>
                  <View style={{ flex: 1, marginRight: spacing.s2 }}>
                    <Text style={styles.name}>{text(c.owner)}</Text>
                    <Text style={styles.meta}>{text(c.email)}</Text>
                  </View>
                  <Badge>{text(c.subscriptionStatus)}</Badge>
                </View>
                <Text style={styles.org}>{text(c.organization)}</Text>
                <Text style={styles.meta}>
                  {text(c.ranches)} ranchos · {text(c.animals)} animales · {used} colaboradores
                </Text>
                <View style={{ gap: 2 }}>
                  <Text style={styles.meta}>
                    Uso de colaboradores · {text(c.plan)} — {used}/{limit < 0 ? '∞' : limit}
                  </Text>
                  <View style={styles.track}>
                    <View style={[styles.trackFill, { width: `${ratio * 100}%` }]} />
                  </View>
                </View>
              </Card>
            );
          }}
        />
      </AsyncState>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  toolbar: { padding: spacing.s4 },
  list: { paddingHorizontal: spacing.s4, paddingBottom: 40, gap: spacing.s3 },
  emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
  card: { gap: spacing.s2 },
  header: { flexDirection: 'row', alignItems: 'flex-start' },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  org: { fontSize: 14, fontWeight: '600', color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
  track: { height: 6, borderRadius: 99, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  trackFill: { height: '100%', backgroundColor: colors.green600 },
});