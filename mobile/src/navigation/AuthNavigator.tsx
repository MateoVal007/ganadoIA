import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { PlansScreen } from '../screens/auth/PlansScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { PaymentScreen } from '../screens/auth/PaymentScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RecoveryScreen } from '../screens/auth/RecoveryScreen';
import type { RegisterUserInput } from '../types/auth';
import { useTheme } from '../theme/ThemeContext';

export type AuthStackParamList = {
  Plans: undefined;
  Register: { planId: string; planName: string };
  Payment: { buyer: RegisterUserInput; planName: string };
  Login: undefined;
  Recovery: undefined;
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

export function AuthNavigator() {
  const { colors } = useTheme();
  return (
    <Stack.Navigator
      initialRouteName="Login"
      screenOptions={{
        // El título vive dentro de cada pantalla (serif de la marca); la barra solo lleva "Atrás".
        headerTitle: '',
        headerBackButtonDisplayMode: 'minimal',
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.green800,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Plans" component={PlansScreen} options={{ title: 'Planes' }} />
      <Stack.Screen
        name="Register"
        component={RegisterScreen}
        options={{ title: 'Crear cuenta' }}
      />
      <Stack.Screen name="Payment" component={PaymentScreen} options={{ title: 'Pago' }} />
      <Stack.Screen
        name="Recovery"
        component={RecoveryScreen}
        options={{ title: 'Recuperar contraseña' }}
      />
    </Stack.Navigator>
  );
}
