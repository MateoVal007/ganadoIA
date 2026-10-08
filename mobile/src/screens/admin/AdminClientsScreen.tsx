import { useMemo, useState } from 'react';
import { FlatList, Text, View, StyleSheet } from 'react-native';
import { useAdminData } from '../../context/AdminDataContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { TextField } from '../../components/ui/TextField';
import { AsyncState } from '../../components/ui/AsyncState';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/AppAlert';
import { Download } from 'lucide-react-native';
import * as XLSX from 'xlsx';
import { saveGeneratedFile } from '../../utils/report-pdf';
import { text, num, money } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

export function AdminClientsScreen() {
  const styles = useThemedStyles(makeStyles);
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

  // Mismas columnas que el botón "Exportar" de la web (clientes-ganadoia.csv).
  const exportCsv = async () => {
    const rows = [
      [
        'Propietario',
        'Correo',
        'Organización',
        'País',
        'Plan',
        'Ranchos',
        'Animales',
        'Colaboradores',
        'Ingresos (USD)',
        'Gastos (USD)',
        'Ganancia (USD)',
      ],
      ...clients.map((c) => [
        text(c.owner),
        text(c.email),
        text(c.organization),
        text(c.country),
        text(c.plan),
        text(c.ranches),
        text(c.animals),
        `${text(c.membersUsed)}/${text(c.memberLimit)}`,
        num(c.incomeUsd).toFixed(2),
        num(c.expenseUsd).toFixed(2),
        num(c.profitUsd).toFixed(2),
      ]),
    ];
    try {
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), 'Clientes');
      const base64 = XLSX.write(book, { type: 'base64', bookType: 'csv' }) as string;
      const result = await saveGeneratedFile('clientes-ganadoia', 'csv', base64, 'text/csv');
      if (result === 'saved') Alert.alert('Listo', 'Se guardó clientes-ganadoia.csv.');
    } catch (caught) {
      Alert.alert('Error', caught instanceof Error ? caught.message : 'No se pudo exportar.');
    }
  };

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        <View style={styles.toolbar}>
          <TextField
            label="Buscar"
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por propietario, organización o correo"
          />
          <Button
            size="sm"
            variant="secondary"
            icon={Download}
            label="Exportar"
            onPress={() => void exportCsv()}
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
                {/* Ganancias registradas en moneda local, expresadas en USD (referencial). */}
                <View style={styles.earnings}>
                  <View style={styles.earningsRow}>
                    <Text style={styles.meta}>Ganancia del propietario</Text>
                    <Text style={[styles.profit, num(c.profitUsd) < 0 && styles.loss]}>
                      {money(c.profitUsd, 'USD')}
                    </Text>
                  </View>
                  <Text style={styles.meta}>
                    Ingresos {money(c.incomeUsd, 'USD')} · Gastos {money(c.expenseUsd, 'USD')} ·
                    desde {text(c.localCurrency, 'moneda local')}
                  </Text>
                </View>
              </Card>
            );
          }}
        />
      </AsyncState>
    </View>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    toolbar: { padding: spacing.s4 },
    list: { paddingHorizontal: spacing.s4, paddingBottom: 40, gap: spacing.s3 },
    emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
    card: { gap: spacing.s2 },
    header: { flexDirection: 'row', alignItems: 'flex-start' },
    name: { fontSize: 15, fontWeight: '700', color: colors.text },
    org: { fontSize: 14, fontWeight: '600', color: colors.text },
    meta: { fontSize: 12, color: colors.muted },
    track: {
      height: 6,
      borderRadius: 99,
      backgroundColor: colors.surfaceMuted,
      overflow: 'hidden',
    },
    trackFill: { height: '100%', backgroundColor: colors.green600 },
    earnings: {
      gap: 2,
      paddingTop: spacing.s2,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    earningsRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    profit: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.green700,
      fontVariant: ['tabular-nums'],
    },
    loss: { color: colors.danger },
  });
