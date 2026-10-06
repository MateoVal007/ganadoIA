import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { colors } from '../theme/tokens';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { AuthNavigator } from './AuthNavigator';
import { AppNavigator } from './AppNavigator';
import { FirstAccessScreen } from '../screens/auth/FirstAccessScreen';
import { OnboardingScreen } from '../screens/auth/OnboardingScreen';
import { AdminNavigator } from './AdminNavigator';
import { UnsupportedRoleScreen } from '../screens/auth/UnsupportedRoleScreen';
import { ExpiredSubscriptionScreen } from '../screens/subscription/ExpiredSubscriptionScreen';

const UNSUPPORTED_ROLES = ['SUPPORT'];
const Stack = createNativeStackNavigator();

// Colores base de la navegación alineados con la paleta de la app.
const navigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.green700,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.danger,
  },
};

export function RootNavigator() {
  const { user, token, loading } = useAuth();
  if (loading) return null;
  const isAdmin = !!user && user.role === 'PLATFORM_ADMIN';
  const isUnsupportedRole = !!user && UNSUPPORTED_ROLES.includes(user.role);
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
        ) : isUnsupportedRole ? (
          <Stack.Screen name="UnsupportedRole" component={UnsupportedRoleScreen} />
        ) : isAdmin ? (
          <Stack.Screen name="Admin" component={AdminNavigator} />
        ) : needsFirstAccess ? (
          <Stack.Screen name="FirstAccess" component={FirstAccessScreen} />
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