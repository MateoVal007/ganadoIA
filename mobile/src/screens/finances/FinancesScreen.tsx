import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import {
  financesApi,
  type FinanceInput,
  type FinanceType,
} from '../../services/owner/finances.api';
import { getFormError } from '../../services/api/client';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, money, formatDate } from '../../utils/format';
import { colors, spacing, radius } from '../../theme/tokens';
import { ui } from '../../theme/ui';
import { typography } from '../../theme/typography';
import { accountCountry, localCurrencyFor } from '../../utils/account';

const incomeCategories = [
  'Venta de ganado',
  'Venta de leche',
  'Venta de productos',
  'Servicios prestados',
  'Subsidios y apoyos',
  'Reembolsos',
  'Otros ingresos',
];
const expenseCategories = [
  'Alimentación',
  'Veterinaria y medicamentos',
  'Nómina',
  'Transporte',
  'Mantenimiento',
  'Infraestructura',
  'Servicios',
  'Compra de ganado',
  'Seguros',
  'Impuestos',
  'Equipamiento',
  'Otros gastos',
];

type FormState = {
  type: FinanceType;
  category: string;
  customCategory: string;
  amount: string;
  currency: string;
  date: string;
  description: string;
};
const emptyForm: FormState = {
  type: 'INCOME',
  category: '',
  customCategory: '',
  amount: '',
  currency: 'BOB',
  date: '',
  description: '',
};

export function FinancesScreen() {
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  // Las finanzas se registran siempre en la moneda local de la cuenta.
  const localCurrency = localCurrencyFor(accountCountry(data?.context, user));
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const canWrite = user?.role === 'PARTNER';
  const ranchId = data ? num(data.context?.ranchId) : 0;

  const income =
    data?.finances.filter((f) => f.type === 'INCOME').reduce((s, f) => s + num(f.amount), 0) ?? 0;
  const expense =
    data?.finances.filter((f) => f.type === 'EXPENSE').reduce((s, f) => s + num(f.amount), 0) ?? 0;

  const categoryOptions = useMemo(() => {
    const base = form.type === 'INCOME' ? incomeCategories : expenseCategories;
    const custom = (data?.financialCategories ?? [])
      .filter((c) => text(c.type) === form.type)
      .map((c) => text(c.name));
    return [...new Set([...custom, ...base])];
  }, [data, form.type]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm, currency: localCurrency });
    setNotice(null);
    setModalOpen(true);
  };

  const openEdit = (finance: Record<string, unknown>) => {
    setEditingId(num(finance.id));
    setForm({
      type: (finance.type as FinanceType) ?? 'INCOME',
      category: text(finance.category, ''),
      customCategory: '',
      amount: text(finance.amount, ''),
      currency: localCurrency,
      date: String(finance.transactionDate ?? '')
        .slice(0, 16)
        .replace('T', ' '),
      description: text(finance.description, ''),
    });
    setNotice(null);
    setModalOpen(true);
  };

  const submit = async () => {
    if (!token) return;
    const category = form.category === '__OTHER__' ? form.customCategory.trim() : form.category;
    if (!category || !form.amount || !form.date) {
      setNotice({ kind: 'error', message: 'Completa categoría, monto y fecha.' });
      return;
    }
    const parsedDate = new Date(form.date.replace(' ', 'T'));
    if (Number.isNaN(parsedDate.getTime())) {
      setNotice({ kind: 'error', message: 'Fecha inválida. Usa AAAA-MM-DD HH:mm.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    const input: FinanceInput = {
      ranchId,
      type: form.type,
      category,
      amount: Number(form.amount),
      currency: form.currency,
      date: parsedDate.toISOString(),
      description: form.description.trim() || undefined,
    };
    try {
      if (editingId) {
        await financesApi.update(token, editingId, input);
      } else {
        await financesApi.create(token, input);
      }
      setModalOpen(false);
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
            <View style={styles.metrics}>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>INGRESOS</Text>
                <Text style={styles.metricValue}>{money(income)}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>GASTOS</Text>
                <Text style={styles.metricValue}>{money(expense)}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>RESULTADO NETO</Text>
                <Text style={styles.metricValue}>{money(income - expense)}</Text>
              </Card>
            </View>

            {data.finances.length ? (
              data.finances.map((f) => (
                <Card key={text(f.id)} style={styles.financeCard}>
                  <View style={styles.financeHeader}>
                    <Text style={styles.financeCategory}>{text(f.category)}</Text>
                    <Text
                      style={[
                        styles.financeAmount,
                        { color: f.type === 'INCOME' ? colors.green700 : colors.danger },
                      ]}
                    >
                      {f.type === 'INCOME' ? '+' : '-'}
                      {money(f.amount, text(f.currency, 'BOB'))}
                    </Text>
                  </View>
                  <Text style={styles.financeMeta}>{formatDate(f.transactionDate)}</Text>
                  {text(f.description, '') !== '' && (
                    <Text style={styles.financeMeta}>{text(f.description)}</Text>
                  )}
                  {canWrite && num(f.createdBy) === user?.id && (
                    <Button label="Editar" variant="secondary" onPress={() => openEdit(f)} />
                  )}
                </Card>
              ))
            ) : (
              <Text style={styles.emptyText}>No hay movimientos financieros registrados.</Text>
            )}
          </ScrollView>
        )}

        {canWrite && (
          <View style={styles.fabWrap}>
            <Button label="Registrar movimiento" onPress={openCreate} />
          </View>
        )}
      </AsyncState>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={typography.h1}>
              {editingId ? 'Editar movimiento' : 'Registrar movimiento'}
            </Text>
            <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          {notice && <Notice kind={notice.kind} message={notice.message} />}
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>Tipo</Text>
            <View style={styles.chipRow}>
              {(['INCOME', 'EXPENSE'] as const).map((value) => (
                <Pressable
                  key={value}
                  onPress={() => setForm((f) => ({ ...f, type: value, category: '' }))}
                  style={[styles.chip, form.type === value && styles.chipActive]}
                >
                  <Text style={form.type === value ? styles.chipTextActive : styles.chipText}>
                    {value === 'INCOME' ? 'Ingreso' : 'Gasto'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>Categoría</Text>
            <View style={styles.chipRow}>
              {categoryOptions.map((category) => (
                <Pressable
                  key={category}
                  onPress={() => setForm((f) => ({ ...f, category }))}
                  style={[styles.chip, form.category === category && styles.chipActive]}
                >
                  <Text
                    style={form.category === category ? styles.chipTextActive : styles.chipText}
                  >
                    {category}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => setForm((f) => ({ ...f, category: '__OTHER__' }))}
                style={[styles.chip, form.category === '__OTHER__' && styles.chipActive]}
              >
                <Text
                  style={form.category === '__OTHER__' ? styles.chipTextActive : styles.chipText}
                >
                  Otra (escribir)
                </Text>
              </Pressable>
            </View>
          </View>
          {form.category === '__OTHER__' && (
            <TextField
              label="Nueva categoría"
              value={form.customCategory}
              onChangeText={(v) => setForm((f) => ({ ...f, customCategory: v }))}
            />
          )}
          <TextField
            label="Monto"
            value={form.amount}
            onChangeText={(v) => setForm((f) => ({ ...f, amount: v }))}
            keyboardType="numeric"
          />
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>Moneda (local de tu cuenta)</Text>
            <View style={styles.chipRow}>
              {[localCurrency].map((currency) => (
                <Pressable
                  key={currency}
                  onPress={() => setForm((f) => ({ ...f, currency }))}
                  style={[styles.chip, form.currency === currency && styles.chipActive]}
                >
                  <Text
                    style={form.currency === currency ? styles.chipTextActive : styles.chipText}
                  >
                    {currency}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <TextField
            label="Fecha y hora (AAAA-MM-DD HH:mm)"
            value={form.date}
            onChangeText={(v) => setForm((f) => ({ ...f, date: v }))}
            placeholder="2026-09-20 14:30"
          />
          <TextField
            label="Descripción"
            value={form.description}
            onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
            multiline
          />
          <Button
            label={saving ? 'Guardando…' : 'Guardar movimiento'}
            onPress={submit}
            disabled={saving}
          />
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: ui.page,
  content: { ...ui.content },
  metrics: { ...ui.metrics, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s3 },
  metricCard: { ...ui.metricCard, flexBasis: '31%', flexGrow: 1 },
  metricLabel: ui.metricLabel,
  metricValue: ui.metricValue,
  financeCard: { gap: spacing.s1 },
  financeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  financeCategory: { fontSize: 15, fontWeight: '700', color: colors.text },
  financeAmount: { fontSize: 15, fontWeight: '700' },
  financeMeta: { fontSize: 13, color: colors.muted },
  emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
  fabWrap: { position: 'absolute', bottom: spacing.s4, left: spacing.s4, right: spacing.s4 },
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
  chipTextActive: { color: '#fff', fontWeight: '700' },
});
