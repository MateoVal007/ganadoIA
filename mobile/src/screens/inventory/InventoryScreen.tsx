import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import {
  inventoryApi,
  type InventoryCategory,
  type InventoryInput,
} from '../../services/owner/inventory.api';
import { getFormError } from '../../services/api/client';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Badge } from '../../components/ui/Badge';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, money } from '../../utils/format';
import { colors, spacing, radius } from '../../theme/tokens';
import { typography } from '../../theme/typography';

const categories: Array<{ value: InventoryCategory; label: string }> = [
  { value: 'FOOD', label: 'Alimento' },
  { value: 'MEDICATION', label: 'Medicamento' },
  { value: 'VACCINE', label: 'Vacuna' },
  { value: 'TOOL', label: 'Herramienta' },
  { value: 'SUPPLY', label: 'Insumo' },
  { value: 'OTHER', label: 'Otro' },
];
const units = [
  ['kg', 'Kilogramo (kg)'],
  ['g', 'Gramo (g)'],
  ['mg', 'Miligramo (mg)'],
  ['t', 'Tonelada (t)'],
  ['L', 'Litro (L)'],
  ['mL', 'Mililitro (mL)'],
  ['m', 'Metro (m)'],
  ['cm', 'Centímetro (cm)'],
  ['m²', 'Metro cuadrado (m²)'],
  ['m³', 'Metro cúbico (m³)'],
  ['unidad', 'Unidad'],
  ['dosis', 'Dosis'],
  ['tableta', 'Tableta'],
  ['cápsula', 'Cápsula'],
  ['ampolla', 'Ampolla'],
  ['vial', 'Vial'],
  ['frasco', 'Frasco'],
  ['bolsa', 'Bolsa'],
  ['saco', 'Saco'],
  ['paquete', 'Paquete'],
  ['caja', 'Caja'],
  ['rollo', 'Rollo'],
  ['par', 'Par'],
  ['gal', 'Galón (gal)'],
] as const;

type FormState = {
  code: string;
  name: string;
  category: InventoryCategory;
  customCategory: string;
  unit: string;
  quantity: string;
  minimumStock: string;
  unitCost: string;
  description: string;
};
const emptyForm: FormState = {
  code: '',
  name: '',
  category: 'FOOD',
  customCategory: '',
  unit: 'kg',
  quantity: '',
  minimumStock: '',
  unitCost: '',
  description: '',
};

export function InventoryScreen() {
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );

  const canWrite = user?.role === 'FIELD_COLLABORATOR';
  const ranchId = data ? num(data.context?.ranchId) : 0;
  const lowStockCount = data
    ? data.inventory.filter((i) => num(i.quantity) < num(i.minimumStock)).length
    : 0;

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setNotice(null);
    setModalOpen(true);
  };

  const openEdit = (item: Record<string, unknown>) => {
    setEditingId(num(item.id));
    setForm({
      code: text(item.code, ''),
      name: text(item.name, ''),
      category: (item.category as InventoryCategory) ?? 'OTHER',
      customCategory: '',
      unit: text(item.unit, 'kg'),
      quantity: text(item.quantity, '0'),
      minimumStock: text(item.minimumStock, '0'),
      unitCost: text(item.unitCost, '0'),
      description: text(item.description, ''),
    });
    setNotice(null);
    setModalOpen(true);
  };

  const submit = async () => {
    if (!token) return;
    if (!form.code.trim() || !form.name.trim() || !form.quantity) {
      setNotice({ kind: 'error', message: 'Completa código, producto y cantidad.' });
      return;
    }
    if (form.category === 'OTHER' && !form.customCategory.trim()) {
      setNotice({ kind: 'error', message: 'Especifica la categoría del producto.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    const input: InventoryInput = {
      ranchId,
      code: form.code.trim(),
      name: form.name.trim(),
      category: form.category,
      customCategory: form.category === 'OTHER' ? form.customCategory.trim() : undefined,
      unit: form.unit,
      quantity: Number(form.quantity),
      minimumStock: form.minimumStock ? Number(form.minimumStock) : undefined,
      unitCost: form.unitCost ? Number(form.unitCost) : undefined,
      description: form.description.trim() || undefined,
    };
    try {
      if (editingId) {
        await inventoryApi.update(token, editingId, input);
      } else {
        await inventoryApi.create(token, input);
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
                <Text style={styles.metricLabel}>PRODUCTOS</Text>
                <Text style={styles.metricValue}>{data.inventory.length}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>BAJO STOCK</Text>
                <Text style={styles.metricValue}>{lowStockCount}</Text>
              </Card>
            </View>

            {data.inventory.length ? (
              data.inventory.map((item) => {
                const isLow = num(item.quantity) < num(item.minimumStock);
                const categoryLabel =
                  categories.find((c) => c.value === item.category)?.label ?? text(item.category);
                return (
                  <Card key={text(item.id)} style={styles.itemCard}>
                    <View style={styles.itemHeader}>
                      <View style={{ flex: 1, marginRight: spacing.s2 }}>
                        <Text style={styles.itemName}>{text(item.name)}</Text>
                        <Text style={styles.itemMeta}>
                          {text(item.code)} · {categoryLabel}
                        </Text>
                      </View>
                      <Badge>{isLow ? 'LOW_STOCK' : 'AVAILABLE'}</Badge>
                    </View>
                    <Text style={styles.itemMeta}>
                      {text(item.quantity)} {text(item.unit, '')} · mínimo{' '}
                      {text(item.minimumStock, '0')}
                    </Text>
                    <Text style={styles.itemMeta}>{money(item.unitCost)}</Text>
                    {canWrite && num(item.createdBy) === user?.id && (
                      <Button
                        label="Editar producto"
                        variant="secondary"
                        onPress={() => openEdit(item)}
                      />
                    )}
                  </Card>
                );
              })
            ) : (
              <Text style={styles.emptyText}>No hay productos registrados.</Text>
            )}
          </ScrollView>
        )}

        {canWrite && (
          <View style={styles.fabWrap}>
            <Button label="Agregar producto" onPress={openCreate} />
          </View>
        )}
      </AsyncState>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={typography.h1}>{editingId ? 'Editar producto' : 'Agregar producto'}</Text>
            <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          {notice && <Notice kind={notice.kind} message={notice.message} />}
          <TextField
            label="Código"
            value={form.code}
            onChangeText={(v) => setForm((f) => ({ ...f, code: v }))}
          />
          <TextField
            label="Producto"
            value={form.name}
            onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
          />
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>Categoría</Text>
            <View style={styles.chipRow}>
              {categories.map((item) => (
                <Pressable
                  key={item.value}
                  onPress={() => setForm((f) => ({ ...f, category: item.value }))}
                  style={[styles.chip, form.category === item.value && styles.chipActive]}
                >
                  <Text
                    style={form.category === item.value ? styles.chipTextActive : styles.chipText}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          {form.category === 'OTHER' && (
            <TextField
              label="Especifica la otra categoría"
              value={form.customCategory}
              onChangeText={(v) => setForm((f) => ({ ...f, customCategory: v }))}
            />
          )}
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>Unidad</Text>
            <View style={styles.chipRow}>
              {units.map(([value, label]) => (
                <Pressable
                  key={value}
                  onPress={() => setForm((f) => ({ ...f, unit: value }))}
                  style={[styles.chip, form.unit === value && styles.chipActive]}
                >
                  <Text style={form.unit === value ? styles.chipTextActive : styles.chipText}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <TextField
            label="Cantidad"
            value={form.quantity}
            onChangeText={(v) => setForm((f) => ({ ...f, quantity: v }))}
            keyboardType="numeric"
          />
          <TextField
            label="Stock mínimo"
            value={form.minimumStock}
            onChangeText={(v) => setForm((f) => ({ ...f, minimumStock: v }))}
            keyboardType="numeric"
          />
          <TextField
            label="Costo unitario"
            value={form.unitCost}
            onChangeText={(v) => setForm((f) => ({ ...f, unitCost: v }))}
            keyboardType="numeric"
          />
          <TextField
            label="Descripción"
            value={form.description}
            onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
            multiline
          />
          <Button
            label={saving ? 'Guardando…' : 'Guardar producto'}
            onPress={submit}
            disabled={saving}
          />
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s4, gap: spacing.s3, paddingBottom: 100 },
  metrics: { flexDirection: 'row', gap: spacing.s3 },
  metricCard: { flex: 1 },
  metricLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.5 },
  metricValue: { fontSize: 22, fontWeight: '700', color: colors.green700, marginTop: spacing.s1 },
  itemCard: { gap: spacing.s2 },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  itemName: { fontSize: 16, fontWeight: '700', color: colors.text },
  itemMeta: { fontSize: 13, color: colors.muted },
  emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
  fabWrap: { position: 'absolute', bottom: spacing.s4, left: spacing.s4, right: spacing.s4 },
  modalPage: { flex: 1, backgroundColor: colors.background },
  modalContent: { padding: spacing.s5, gap: spacing.s4 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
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