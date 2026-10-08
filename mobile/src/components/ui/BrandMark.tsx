import { Image, Text, View, StyleSheet } from 'react-native';

import { fonts } from '../../theme/typography';
import logo from '../../../assets/brand/logo-mark.png';
import { useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

// Logo de la marca con el nombre al lado, igual que en la barra lateral de la web.
export function BrandMark({ size = 36, showName = true }: { size?: number; showName?: boolean }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="GanadoIA">
      <Image
        source={logo}
        style={[styles.mark, { width: size, height: size, borderRadius: size * 0.28 }]}
        accessibilityIgnoresInvertColors
      />
      {showName && <Text style={[styles.name, { fontSize: size * 0.56 }]}>GanadoIA</Text>}
    </View>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    mark: { backgroundColor: colors.green950 },
    name: { fontFamily: fonts.display, color: colors.text, letterSpacing: -0.4 },
  });
