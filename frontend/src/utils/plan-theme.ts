import type { CSSProperties } from 'react';
import type { PlanTheme } from '../../../shared/plan-theme';

// La lógica de colores vive en shared/plan-theme.ts (la misma que usa la app).
export * from '../../../shared/plan-theme';

/** Variables CSS que consumen las tarjetas de planes. */
export function planThemeStyle(theme: PlanTheme) {
  const angle = theme.metallic ? 135 : 150;
  const positions = theme.metallic ? [0, 18, 42, 62, 100] : [0, 55, 100];
  return {
    '--plan-bg': `linear-gradient(${angle}deg, ${theme.stops
      .map((stop, i) => `${stop} ${positions[i]}%`)
      .join(', ')})`,
    '--plan-solid': theme.stops[1],
    '--plan-fg': theme.text,
    '--plan-border': theme.border,
  } as CSSProperties;
}
