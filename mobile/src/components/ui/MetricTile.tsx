import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Card } from './Card';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

type Props = { label: string; value: string | number; icon?: LucideIcon };

// Indicador del panel: dos por fila en teléfono y cuatro en tableta, como la grilla de la web.
export function MetricTile({ label, value, icon: Icon }: Props) {
  const { colors, ui } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { width } = useWindowDimensions();
  const basis = width >= 720 ? '22%' : '46%';

  return (
    <Card style={[styles.card, { flexBasis: basis }]}>
      <View style={styles.top}>
        <Text style={styles.label} numberOfLines={2}>
          {label}
        </Text>
        {Icon && (
          <View style={styles.icon}>
            <Icon size={16} color={colors.green700} />
          </View>
        )}
      </View>
      <Text style={ui.metricValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </Card>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    card: { ...ui.metricCard, flexGrow: 1, minWidth: 140 },
    top: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 8,
    },
    label: { ...ui.metricLabel, flex: 1 },
    icon: {
      width: 30,
      height: 30,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 9,
      backgroundColor: colors.green50,
    },
  });
