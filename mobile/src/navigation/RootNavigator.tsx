import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { AuthNavigator } from './AuthNavigator';
import { AppNavigator } from './AppNavigator';
import { FirstAccessScreen } from '../screens/auth/FirstAccessScreen';
import { OnboardingScreen } from '../screens/auth/OnboardingScreen';
import { AdminNavigator } from './AdminNavigator';
import { UnsupportedRoleScreen } from '../screens/auth/UnsupportedRoleScreen';

const UNSUPPORTED_ROLES = ['SUPPORT'];
const Stack = createNativeStackNavigator();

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
    <NavigationContainer>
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
        ) : (
          <Stack.Screen name="Main" component={AppNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}