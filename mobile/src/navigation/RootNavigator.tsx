import { useMemo } from 'react';
import { DarkTheme, DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';

import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import { AuthNavigator } from './AuthNavigator';
import { AppNavigator } from './AppNavigator';
import { FirstAccessScreen } from '../screens/auth/FirstAccessScreen';
import { OnboardingScreen } from '../screens/auth/OnboardingScreen';
import { AdminNavigator } from './AdminNavigator';
import { SupportNavigator } from './SupportNavigator';
import { ExpiredSubscriptionScreen } from '../screens/subscription/ExpiredSubscriptionScreen';

const Stack = createNativeStackNavigator();

export function RootNavigator() {
  const { colors, isDark } = useTheme();
  // Colores base de la navegación alineados con la paleta activa (claro u oscuro).
  const navigationTheme = useMemo<Theme>(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.green700,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.danger,
      },
    };
  }, [colors, isDark]);
  const { user, token, loading } = useAuth();
  if (loading) return null;
  const isAdmin = !!user && user.role === 'PLATFORM_ADMIN';
  const isSupport = !!user && user.role === 'SUPPORT';
  const needsFirstAccess = !!token && !!user && (user.mustChangePassword || !user.emailVerified);
  const needsOnboarding =
    !!token &&
    !!user &&
    user.role === 'RANCH_OWNER' &&
    !needsFirstAccess &&
    !user.onboardingCompleted;

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!token || !user ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : isAdmin ? (
          <Stack.Screen name="Admin" component={AdminNavigator} />
        ) : needsFirstAccess ? (
          // Las cuentas de soporte nacen con contraseña temporal: primero se cambia, como en la web.
          <Stack.Screen name="FirstAccess" component={FirstAccessScreen} />
        ) : isSupport ? (
          <Stack.Screen name="Support" component={SupportNavigator} />
        ) : needsOnboarding ? (
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        ) : user.subscriptionLocked ? (
          // Suscripción vencida: la única pantalla disponible es la de pago.
          <Stack.Screen name="ExpiredSubscription" component={ExpiredSubscriptionScreen} />
        ) : (
          <Stack.Screen name="Main" component={AppNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
