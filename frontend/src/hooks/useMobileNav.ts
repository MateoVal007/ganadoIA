import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

// Estado del menú lateral en pantallas pequeñas: se cierra al cambiar de ruta,
// con Escape y al volver a un ancho de escritorio. Solo afecta la presentación.
export function useMobileNav() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((value) => !value), []);

  useEffect(() => {
    close();
  }, [pathname, close]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close();
    const desktop = window.matchMedia('(min-width: 761px)');
    const onResize = () => desktop.matches && close();
    window.addEventListener('keydown', onKey);
    desktop.addEventListener('change', onResize);
    document.documentElement.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      desktop.removeEventListener('change', onResize);
      document.documentElement.style.overflow = '';
    };
  }, [open, close]);

  return { open, close, toggle };
}
