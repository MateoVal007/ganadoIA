import { SafeAreaView, ScrollView, StyleSheet, ViewProps } from 'react-native';
import { useBreakpoint } from '../../hooks/useBreakpoint';
import { spacing } from '../../theme/tokens';
import { useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

export function Screen({
  children,
  scroll = true,
}: {
  children: React.ReactNode;
  scroll?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  const breakpoint = useBreakpoint();
  const horizontal =
    breakpoint === 'desktop' ? spacing.s6 * 2 : breakpoint === 'tablet' ? spacing.s6 : spacing.s4;
  const Wrapper = scroll ? ScrollView : ({ children }: ViewProps) => <>{children}</>;
  return (
    <SafeAreaView style={styles.safeArea}>
      <Wrapper contentContainerStyle={[styles.content, { paddingHorizontal: horizontal }]}>
        {children}
      </Wrapper>
    </SafeAreaView>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    content: { paddingVertical: spacing.s5, gap: spacing.s4 },
  });
