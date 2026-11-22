import type { RegisterUserInput } from './auth.model';

function readStored<T>(key: string): T | null {
  try {
    const value = sessionStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

export const registrationFlow = {
  planCode: () => sessionStorage.getItem('selectedPlan'),
  planName: () => sessionStorage.getItem('selectedPlanName'),
  selectPlan(code: string, name: string) {
    sessionStorage.setItem('selectedPlan', code);
    sessionStorage.setItem('selectedPlanName', name);
  },
  clearPlan() {
    sessionStorage.removeItem('selectedPlan');
    sessionStorage.removeItem('selectedPlanName');
  },
  registration: () => readStored<RegisterUserInput>('pendingRegistration'),
  saveRegistration: (input: RegisterUserInput) =>
    sessionStorage.setItem('pendingRegistration', JSON.stringify(input)),
  clearRegistration: () => sessionStorage.removeItem('pendingRegistration'),
  changePlan: () => readStored<Record<string, unknown>>('changePlan'),
  saveChangePlan: (plan: Record<string, unknown>) =>
    sessionStorage.setItem('changePlan', JSON.stringify(plan)),
  clearChangePlan: () => sessionStorage.removeItem('changePlan'),
};
