// Tokens de diseño compartidos con la versión web (frontend/src/index.css).
export const lightColors = {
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
  inputBorder: '#cdd9d2',
  text: '#142e25',
  muted: '#66756e',
  placeholder: '#8a9891',
  background: '#f5f7f5',
  danger: '#b4232c',
  dangerHover: '#941b23',
  dangerSoft: '#fff4f3',
  dangerBorder: '#f2c4c1',
  overlay: 'rgba(9, 24, 18, 0.52)',
  successSoft: '#effaf3',
  successBorder: '#b9e2ca',
  successText: '#155b41',
  dangerText: '#a2271f',
  amberText: '#8a5a00',
  amberSoft: '#fbeccb',
  amberBorder: '#f3d9a4',
  amberSurface: '#fdf8ec',
  skeleton: '#e7ece9',
  onPrimary: '#ffffff',
  primary: '#147347',
  primaryPressed: '#115c3d',
  inputBg: '#ffffff',
  chrome: '#ffffff',
  chromeAlt: '#f6f8f6',
  softBg: '#f2f8f5',
  softBorder: '#c9e3d6',
  softText: '#115c3d',
  softPressed: '#e5f3eb',
  dangerSolid: '#b4232c',
  dangerSolidPressed: '#941b23',
} as const;

export type Palette = { [K in keyof typeof lightColors]: string };

// Misma paleta que el modo oscuro de la web (frontend/src/index.css, [data-theme='dark']).
export const darkColors: Palette = {
  green950: '#eef8f3',
  green900: '#b7e8cf',
  green800: '#8be0b2',
  green700: '#83dda9',
  green600: '#198754',
  green100: '#1d3329',
  green50: '#1c3529',
  surface: '#181b1e',
  surfaceMuted: '#1f2226',
  border: '#2d3237',
  inputBorder: '#3b4148',
  text: '#eef1ef',
  muted: '#a8afac',
  placeholder: '#858c89',
  background: '#0f1113',
  danger: '#ff7b84',
  dangerHover: '#ff9aa1',
  dangerSoft: '#2c1718',
  dangerBorder: '#5e2a2c',
  overlay: 'rgba(5, 6, 7, 0.76)',
  successSoft: '#173a29',
  successBorder: '#2d5241',
  successText: '#8be0b2',
  dangerText: '#ffb3b7',
  amberText: '#f2cd76',
  amberSoft: '#3a2e12',
  amberBorder: '#5c4a1f',
  amberSurface: '#2a2412',
  skeleton: '#2d3237',
  onPrimary: '#ffffff',
  primary: '#198754',
  primaryPressed: '#147347',
  inputBg: '#1d2024',
  chrome: '#141619',
  chromeAlt: '#1c1f23',
  softBg: '#1c3529',
  softBorder: '#2d5241',
  softText: '#8be0b2',
  softPressed: '#234233',
  dangerSolid: '#c9333d',
  dangerSolidPressed: '#a82a33',
};

export const lightStatus = {
  success: { bg: '#e1f5ea', fg: '#0b6b3a' },
  info: { bg: '#e3effd', fg: '#1a5a9e' },
  warning: { bg: '#fdf1d3', fg: '#8a5a00' },
  danger: { bg: '#fde4e5', fg: '#a8202a' },
  neutral: { bg: '#ebeeec', fg: '#4f5b55' },
} as const;

export type StatusPalette = Record<keyof typeof lightStatus, { bg: string; fg: string }>;

export const darkStatus: StatusPalette = {
  success: { bg: '#173a29', fg: '#8be0b2' },
  info: { bg: '#172c44', fg: '#9cc8f5' },
  warning: { bg: '#3a2e12', fg: '#f2cd76' },
  danger: { bg: '#3b1d1f', fg: '#ffb3b7' },
  neutral: { bg: '#2a2e33', fg: '#c3d1cb' },
};

// Escala de 4 pt: los bloques respiran entre secciones y se agrupan dentro de ellas.
export const spacing = { s1: 4, s2: 8, s3: 12, s4: 16, s5: 24, s6: 32, s7: 48 } as const;
export const radius = { xs: 7, sm: 10, md: 12, lg: 16, xl: 20, pill: 999 } as const;

// Sombras teñidas del verde de la marca, con desplazamiento y desenfoque suave.
export const shadow = {
  sm: {
    shadowColor: '#0a3022',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  md: {
    shadowColor: '#0a3022',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  lg: {
    shadowColor: '#082a1d',
    shadowOpacity: 0.18,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
} as const;

// Ancho máximo del contenido en tablets y pantallas grandes.
export const layout = { contentMax: 1040, formMax: 560 } as const;
