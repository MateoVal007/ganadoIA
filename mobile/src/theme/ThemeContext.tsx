import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  makeDrawerScreenOptions,
  makeDrawerStyles,
  type DrawerScreenOptions,
  type DrawerStyles,
} from '../navigation/drawerTheme';
import {
  darkColors,
  darkStatus,
  lightColors,
  lightStatus,
  type Palette,
  type StatusPalette,
} from './tokens';
import { makeTypography, type Typography } from './typography';
import { makeUi, type Ui } from './ui';

export type ThemeMode = 'light' | 'dark';

export type AppTheme = {
  mode: ThemeMode;
  isDark: boolean;
  colors: Palette;
  status: StatusPalette;
  ui: Ui;
  /** Alto de la barra de navegación del sistema (botones o gestos) para no tapar botones inferiores. */
  bottomInset: number;
  typography: Typography;
  drawerStyles: DrawerStyles;
  drawerScreenOptions: DrawerScreenOptions;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
};

const THEME_KEY = 'ganadoia-theme';

const ThemeContext = createContext<AppTheme | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { bottom: bottomInset } = useSafeAreaInsets();
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [stored, setStored] = useState<ThemeMode | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((value) => {
        if (value === 'light' || value === 'dark') setStored(value);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const mode: ThemeMode = stored ?? system;

  const setMode = useCallback((next: ThemeMode) => {
    setStored(next);
    AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
  }, []);

  const toggleTheme = useCallback(
    () => setMode(mode === 'dark' ? 'light' : 'dark'),
    [mode, setMode],
  );

  const theme = useMemo<AppTheme>(() => {
    const colors = mode === 'dark' ? darkColors : lightColors;
    return {
      mode,
      isDark: mode === 'dark',
      colors,
      status: mode === 'dark' ? darkStatus : lightStatus,
      ui: makeUi(colors, bottomInset),
      bottomInset,
      typography: makeTypography(colors),
      drawerStyles: makeDrawerStyles(colors),
      drawerScreenOptions: makeDrawerScreenOptions(colors),
      setMode,
      toggleTheme,
    };
  }, [mode, bottomInset, setMode, toggleTheme]);

  // Hasta leer la preferencia guardada se pinta el fondo del tema del sistema para evitar un destello.
  if (!ready) {
    const background = system === 'dark' ? darkColors.background : lightColors.background;
    return <View style={{ flex: 1, backgroundColor: background }} />;
  }

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): AppTheme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme debe usarse dentro de ThemeProvider');
  return theme;
}

/** Crea los estilos de una pantalla con la paleta activa y los recalcula solo al cambiar de tema. */
export function useThemedStyles<T>(make: (theme: AppTheme) => T): T {
  const theme = useTheme();
  return useMemo(() => make(theme), [make, theme]);
}
