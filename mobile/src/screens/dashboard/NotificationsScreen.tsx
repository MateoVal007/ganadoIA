import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { Bell } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { ownerApi } from '../../controllers/owner.controller';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { AsyncState } from '../../components/ui/AsyncState';
import { text } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

export function NotificationsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const { token } = useAuth();

  const markAllRead = async () => {
    if (!token) return;
    await ownerApi.markNotificationsRead(token);
    reload();
  };

  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            <Button label="Marcar todas como leídas" variant="secondary" onPress={markAllRead} />
            {data.notifications.length ? (
              data.notifications.map((n) => (
                <Card key={text(n.id)} style={[styles.card, n.isRead ? styles.cardRead : null]}>
                  <Bell size={20} color={colors.green700} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{text(n.title)}</Text>
                    <Text style={styles.body}>{text(n.body)}</Text>
                  </View>
                  {!n.isRead && <Badge>NEW</Badge>}
                </Card>
              ))
            ) : (
              <Text style={styles.emptyText}>No tienes notificaciones.</Text>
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
    card: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s3 },
    cardRead: { opacity: 0.6 },
    title: { fontSize: 15, fontWeight: '700', color: colors.text },
    body: { fontSize: 13, color: colors.muted, marginTop: 2 },
    emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
  });
