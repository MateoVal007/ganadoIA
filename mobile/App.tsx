import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SourceSerif4_600SemiBold } from '@expo-google-fonts/source-serif-4';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AlertHost } from './src/components/ui/AppAlert';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';

function AppContent() {
  const { colors, isDark } = useTheme();
  // La serif de la marca se carga antes de pintar para que los títulos no salten.
  const [fontsLoaded, fontError] = useFonts({ SourceSerif4_600SemiBold });
  if (!fontsLoaded && !fontError)
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  return (
    <>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
      <AlertHost />
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppContent />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
