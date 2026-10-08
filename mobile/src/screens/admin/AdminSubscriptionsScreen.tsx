import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { useAdminData } from '../../context/AdminDataContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, formatDate } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

export function AdminSubscriptionsScreen() {
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useAdminData();
  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            {data.subscriptions.length ? (
              data.subscriptions.map((s, index) => (
                <Card key={index} style={{ gap: spacing.s1 }}>
                  <View style={styles.row}>
                    <Text style={styles.primary}>{text(s.owner)}</Text>
                    <Badge>{text(s.status)}</Badge>
                  </View>
                  <Text style={styles.meta}>
                    {text(s.organization)} · Plan {text(s.plan)}
                  </Text>
                  <Text style={styles.meta}>
                    {formatDate(s.startDate)} — {formatDate(s.endDate)}
                  </Text>
                </Card>
              ))
            ) : (
              <Text style={styles.meta}>Sin suscripciones registradas.</Text>
            )}
          </ScrollView>
        )}
      </AsyncState>
    </View>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    primary: { fontSize: 15, fontWeight: '700', color: colors.text },
    meta: { fontSize: 13, color: colors.muted },
  });
