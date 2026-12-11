/** Fondo oscuro detrás del menú lateral en móviles: al tocarlo se cierra el menú. */
export function MobileNavBackdrop({
  open,
  onClose,
  className,
}: {
  open: boolean;
  onClose: () => void;
  className?: string;
}) {
  if (!open) return null;
  return <div role="presentation" className={className} onClick={onClose} aria-hidden="true" />;
}
