/**
 * Tema de la web (claro u oscuro).
 * - Automático: oscuro de 19:00 a 7:00 y claro de día, según la hora del dispositivo.
 * - Manual: el botón fija un tema hasta el próximo cambio automático (7:00 o 19:00); después
 *   vuelve a mandar el horario, así el modo automático nunca queda desactivado para siempre.
 */
export type Theme = 'light' | 'dark';

const THEME_KEY = 'ganadoia-theme';
export const THEME_EVENT = 'ganadoia-theme-change';
const NIGHT_START = 19;
const DAY_START = 7;

const isNight = (date: Date) => date.getHours() >= NIGHT_START || date.getHours() < DAY_START;

export const automaticTheme = (date = new Date()): Theme => (isNight(date) ? 'dark' : 'light');

/** Momento del próximo cambio automático (7:00 o 19:00). */
export function nextAutomaticSwitch(date = new Date()) {
  const next = new Date(date);
  if (isNight(date)) {
    if (date.getHours() >= NIGHT_START) next.setDate(next.getDate() + 1);
    next.setHours(DAY_START, 0, 0, 0);
  } else next.setHours(NIGHT_START, 0, 0, 0);
  return next.getTime();
}

const isTheme = (value: unknown): value is Theme => value === 'light' || value === 'dark';

function saveManual(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify({ theme, until: nextAutomaticSwitch() }));
  } catch {
    // Sin almacenamiento (modo privado): el tema elegido vale solo para esta visita.
  }
}

/** Tema elegido con el botón y todavía vigente, o null si manda el horario. */
function manualTheme(): Theme | null {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (!raw) return null;
    // Preferencia guardada por versiones anteriores ("light"/"dark"): se respeta hasta el
    // próximo cambio automático.
    if (isTheme(raw)) {
      saveManual(raw);
      return raw;
    }
    const saved = JSON.parse(raw) as { theme?: unknown; until?: unknown };
    if (isTheme(saved.theme) && typeof saved.until === 'number' && saved.until > Date.now())
      return saved.theme;
    localStorage.removeItem(THEME_KEY);
  } catch {
    // Valor dañado o almacenamiento bloqueado: manda el horario.
  }
  return null;
}

export const currentTheme = (): Theme => manualTheme() ?? automaticTheme();

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (root.dataset.theme === theme) return;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  window.dispatchEvent(new CustomEvent<Theme>(THEME_EVENT, { detail: theme }));
}

/** Botón: fija el tema hasta el próximo cambio automático. */
export function chooseTheme(theme: Theme) {
  saveManual(theme);
  applyTheme(theme);
}

/** Aplica el tema al cargar y lo actualiza solo al llegar las 7:00 o las 19:00. */
export function startAutomaticTheme() {
  applyTheme(currentTheme());
  window.setInterval(() => applyTheme(currentTheme()), 60_000);
  // Otra pestaña cambió el tema con el botón.
  window.addEventListener('storage', (event) => {
    if (event.key === THEME_KEY) applyTheme(currentTheme());
  });
}
