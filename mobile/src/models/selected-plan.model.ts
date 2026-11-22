import AsyncStorage from '@react-native-async-storage/async-storage';

const key = 'selectedPlan';

export const selectedPlan = {
  save: (code: string) => AsyncStorage.setItem(key, code).catch(() => undefined),
  read: () => AsyncStorage.getItem(key).catch(() => null),
  clear: () => AsyncStorage.removeItem(key).catch(() => undefined),
};
