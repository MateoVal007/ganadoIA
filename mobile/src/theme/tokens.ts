export const colors = {
  green950: '#092f22',
  green900: '#0d4430',
  green800: '#115c3d',
  green700: '#147347',
  green600: '#198754',
  green100: '#e5f3eb',
  green50: '#f2f8f5',
  surface: '#ffffff',
  surfaceMuted: '#f6f8f6',
  border: '#dbe4df',
  text: '#142e25',
  muted: '#66756e',
  background: '#f5f7f5',
} as const;

export const status = {
  success: { bg: '#d8f7e5', fg: '#08743d' },
  info: { bg: '#dcecff', fg: '#175ea8' },
  warning: { bg: '#fff0c9', fg: '#956000' },
  danger: { bg: '#ffe0e2', fg: '#b4232c' },
  neutral: { bg: '#e9ecea', fg: '#4f5b55' },
} as const;

export const spacing = { s1: 4, s2: 8, s3: 12, s4: 16, s5: 24, s6: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 16 } as const;

export const shadow = {
  sm: { shadowColor: '#0a3022', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  lg: { shadowColor: '#082a1d', shadowOpacity: 0.14, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
} as const;