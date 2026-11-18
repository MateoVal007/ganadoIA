import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { chooseTheme, currentTheme, THEME_EVENT, type Theme } from '../../models/theme.model';

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  // El tema también cambia solo (7:00 / 19:00) o desde otra pestaña: el icono lo acompaña.
  useEffect(() => {
    const sync = (event: Event) => setTheme((event as CustomEvent<Theme>).detail);
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    chooseTheme(next);
    setTheme(next);
  };
  const label = `Activar modo ${theme === 'dark' ? 'claro' : 'oscuro'}`;
  return (
    <button
      className="theme-toggle"
      type="button"
      onClick={toggle}
      title={`${label} (cambia solo según la hora: oscuro de 19:00 a 7:00)`}
      aria-label={label}
    >
      {theme === 'dark' ? <Sun /> : <Moon />}
    </button>
  );
}
