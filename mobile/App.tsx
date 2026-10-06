import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SourceSerif4_600SemiBold } from '@expo-google-fonts/source-serif-4';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider } from './src/context/AuthContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { colors } from './src/theme/tokens';

export default function App() {
  // La serif de la marca se carga antes de pintar para que los títulos no salten.
  const [fontsLoaded, fontError] = useFonts({ SourceSerif4_600SemiBold });
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
      <StatusBar style="dark" />
    </GestureHandlerRootView>
  );
}
