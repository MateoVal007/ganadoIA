import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.eyebrow}>APLICACIÓN ANDROID</Text>
        <Text style={styles.title}>GanadoIA</Text>
        <Text style={styles.description}>
          La base móvil está preparada. Las pantallas finales seguirán el diseño aprobado del
          proyecto.
        </Text>
      </View>
      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F7F5',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  eyebrow: {
    color: '#39745E',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: {
    marginTop: 8,
    color: '#17352B',
    fontSize: 42,
    fontWeight: '700',
  },
  description: {
    marginTop: 16,
    color: '#496158',
    fontSize: 17,
    lineHeight: 26,
  },
});
