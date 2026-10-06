import type { CSSProperties } from 'react';

/**
 * Colores de la tarjeta de un plan a partir de un único color elegido por el administrador.
 * "Metálica" genera un degradado con un brillo intermedio (oro, platino…); "normal", un
 * degradado suave del mismo tono. El texto se elige claro u oscuro según el contraste.
 * Debe mantenerse igual a mobile/src/utils/plan-theme.ts.
 */
export interface PlanTheme {
  stops: string[];
  text: string;
  border: string;
  metallic: boolean;
}

// Colores de los planes anteriores a que el administrador pudiera elegirlos.
const legacy: Record<string, { color: string; metallic: boolean }> = {
  basic: { color: '#194b37', metallic: false },
  standard: { color: '#1a8a56', metallic: false },
  premium: { color: '#b98520', metallic: true },
  platinum: { color: '#a9b3ba', metallic: true },
};
export const DEFAULT_PLAN_COLOR = '#1a8a56';

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function normalizeHex(value: string): string | null {
  const raw = value.trim().replace(/^#/, '');
  const full = raw.length === 3 ? [...raw].map((c) => c + c).join('') : raw;
  return /^[0-9a-f]{6}$/i.test(full) ? `#${full.toLowerCase()}` : null;
}

export function hexToRgb(hex: string): [number, number, number] {
  const value = normalizeHex(hex) ?? DEFAULT_PLAN_COLOR;
  return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)) as [number, number, number];
}

export function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b]
    .map((v) =>
      Math.round(clamp(v, 0, 255))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h =
    max === rn
      ? (gn - bn) / d + (gn < bn ? 6 : 0)
      : max === gn
        ? (bn - rn) / d + 2
        : (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number) {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
}

// Luminancia relativa y contraste (WCAG) para que el texto de la tarjeta siempre se lea.
function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
const LIGHT_TEXT = '#f6faf8';
const MIN_CONTRAST = 3.5;

export function planTheme(
  color?: string | null,
  metallic?: boolean | null,
  code?: string,
): PlanTheme {
  const fallback = legacy[String(code ?? '').toLowerCase()];
  const base = normalizeHex(color ?? '') ?? fallback?.color ?? DEFAULT_PLAN_COLOR;
  const isMetal = metallic ?? fallback?.metallic ?? false;
  const [h, s, l] = rgbToHsl(hexToRgb(base));
  const tone = (delta: number, saturation = s) =>
    hslToHex(h, clamp(saturation), clamp(l + delta, 0.05, 0.94));

  // El texto (claro u oscuro) se decide por el tono base, que ocupa casi toda la tarjeta.
  const darkText = hslToHex(h, clamp(s * 0.6), 0.11);
  const reference = isMetal ? tone(0.05) : base;
  const useDark = contrast(darkText, reference) > contrast(LIGHT_TEXT, reference);
  const text = useDark ? darkText : LIGHT_TEXT;

  // Metálica: sombra, tono, reflejo brillante, tono y sombra. Normal: degradado suave.
  const bands: Array<[number, number]> = isMetal
    ? [
        [-0.24, 1],
        [-0.06, 1],
        [0.27, 0.85],
        [0, 1],
        [-0.2, 1],
      ]
    : [
        [0.03, 1],
        [-0.1, 1],
        [-0.19, 1],
      ];
  const stops = bands.map(([delta, saturation]) => {
    let lightness = clamp(l + delta, 0.05, 0.94);
    // Si una franja queda muy cerca del color del texto, se aclara u oscurece lo justo.
    for (
      let i = 0;
      i < 45 && contrast(text, hslToHex(h, clamp(s * saturation), lightness)) < MIN_CONTRAST;
      i++
    )
      lightness = clamp(lightness + (useDark ? 0.02 : -0.02), 0.03, 0.97);
    return hslToHex(h, clamp(s * saturation), lightness);
  });
  return {
    stops,
    text,
    border: isMetal ? tone(0.32) : tone(0.2),
    metallic: isMetal,
  };
}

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
