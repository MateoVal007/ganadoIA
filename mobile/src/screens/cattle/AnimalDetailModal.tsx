import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Wheat, X } from 'lucide-react-native';
import type { OwnerData } from '../../services/owner/owner.api';
import { Badge } from '../../components/ui/Badge';
import { formatDate, money, num, text } from '../../utils/format';
import { objectiveLabel, planItems, planZones, quantity } from '../../utils/feeding';
import { radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

/** Ficha del animal con su plan de alimentación, como el detalle del panel web. */
export function AnimalDetailModal({
  data,
  animal,
  onClose,
}: {
  data: OwnerData;
  animal: Record<string, unknown> | null;
  onClose: () => void;
}) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const plan = animal
    ? data.feedingPlans.find((item) => num(item.id) === num(animal.feedingPlanId))
    : undefined;
  const items = planItems(plan);
  const corral = animal ? planZones(plan).find((zone) => zone.zoneId === num(animal.zoneId)) : null;
  const heads = Math.max(corral?.headcount ?? 1, 1);

  return (
    <Modal visible={Boolean(animal)} animationType="slide" onRequestClose={onClose}>
      {animal && (
        <ScrollView style={styles.page} contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <Text style={typography.h1}>Animal {text(animal.code)}</Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
            >
              <X size={22} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.facts}>
            {(
              [
                ['Caravana', text(animal.earTag)],
                ['Sexo', animal.sex === 'MALE' ? 'Macho' : 'Hembra'],
                ['Raza', text(animal.breed)],
                ['Nacimiento', formatDate(animal.birthDate)],
                ['Peso', `${text(animal.weight, '0')} kg`],
                ['Zona', text(animal.zone, 'Sin zona')],
                ['Condición', null],
                ['Valor estimado', money(animal.estimatedValue)],
              ] as Array<[string, string | null]>
            ).map(([label, value]) => (
              <View key={label} style={styles.fact}>
                <Text style={styles.factLabel}>{label}</Text>
                {value === null ? (
                  <Badge>{text(animal.healthStatus)}</Badge>
                ) : (
                  <Text style={styles.factValue}>{value}</Text>
                )}
              </View>
            ))}
          </View>

          <View style={styles.sectionTitle}>
            <Wheat size={18} color={colors.green700} />
            <Text style={typography.h2}>Plan de alimentación</Text>
          </View>
          {plan ? (
            <>
              <View style={styles.planLine}>
                <Text style={styles.planName}>{text(plan.name)}</Text>
                <Text style={styles.muted}>· {objectiveLabel(plan.objective)} ·</Text>
                <Badge>{text(plan.status)}</Badge>
              </View>
              {items.map((item) => (
                <View key={item.inventoryItemId} style={styles.itemCard}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Row
                    label="Consumo del corral/día"
                    value={quantity(item.dailyQuantity, item.unit)}
                  />
                  <Row
                    label="Porción aprox. por animal"
                    value={quantity(item.dailyQuantity / heads, item.unit)}
                  />
                  <Row
                    label="Costo del corral/día"
                    value={money(item.dailyQuantity * item.unitCost)}
                  />
                </View>
              ))}
            </>
          ) : (
            <Text style={styles.muted}>
              {animal.zone
                ? `La zona ${text(animal.zone)} no tiene un plan de alimentación asignado.`
                : 'El animal no está asignado a ninguna zona, por eso no recibe un plan.'}
            </Text>
          )}
        </ScrollView>
      )}
    </Modal>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.modalPage,
    content: ui.modalContent,
    header: {
      ...ui.modalHeader,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    facts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
    fact: {
      flexGrow: 1,
      flexBasis: '45%',
      gap: 4,
      padding: spacing.s3,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    factLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
    factValue: { fontSize: 15, fontWeight: '700', color: colors.text, flexShrink: 1 },
    sectionTitle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s2,
      marginTop: spacing.s2,
    },
    planLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.s2 },
    planName: { fontSize: 15, fontWeight: '700', color: colors.text },
    muted: { fontSize: 13, color: colors.muted },
    itemCard: {
      gap: 4,
      padding: spacing.s3,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    itemName: { fontSize: 14, fontWeight: '700', color: colors.text },
    row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.s2 },
    rowValue: {
      flexShrink: 1,
      maxWidth: '48%',
      fontSize: 13,
      fontWeight: '600',
      color: colors.text,
      textAlign: 'right',
    },
  });
