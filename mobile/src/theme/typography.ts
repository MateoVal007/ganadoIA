import type { Palette } from './tokens';

// Serif de la marca para títulos (igual que la web) y la fuente del sistema para el resto,
// que en móvil se lee mejor y respeta el tamaño de texto del usuario.
export const fonts = {
  display: 'SourceSerif4_600SemiBold',
} as const;

export const makeTypography = (colors: Palette) => ({
  display: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.6,
    color: colors.text,
  },
  h1: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.5,
    color: colors.text,
  },
  h2: { fontSize: 17, fontWeight: '700' as const, letterSpacing: -0.2, color: colors.text },
  h3: { fontSize: 15, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22, color: colors.text },
  muted: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20, color: colors.muted },
  small: { fontSize: 13, fontWeight: '600' as const, letterSpacing: 0.2 },
  label: { fontSize: 14, fontWeight: '600' as const, color: colors.text },
  caption: { fontSize: 12, fontWeight: '400' as const, color: colors.muted },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700' as const,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: colors.muted,
  },
});

export type Typography = ReturnType<typeof makeTypography>;
