// Tokens de diseño compartidos con la versión web (frontend/src/index.css).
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
} as const;

export const status = {
  success: { bg: '#e1f5ea', fg: '#0b6b3a' },
  info: { bg: '#e3effd', fg: '#1a5a9e' },
  warning: { bg: '#fdf1d3', fg: '#8a5a00' },
  danger: { bg: '#fde4e5', fg: '#a8202a' },
  neutral: { bg: '#ebeeec', fg: '#4f5b55' },
} as const;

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
