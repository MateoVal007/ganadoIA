import type { FocusEvent, FormEvent } from 'react';

/**
 * Limpieza de espacios mientras se escribe: nada al inicio y nunca dos seguidos. El espacio del
 * final se permite mientras se escribe (hace falta para la siguiente palabra) y se quita al salir.
 */
export const tidySpaces = (value: string) => value.replace(/^\s+/, '').replace(/\s{2,}/g, ' ');

/** Quita todos los espacios (documentos, códigos, correos). */
export const noSpaces = (value: string) => value.replace(/\s/g, '');

/** Reemplaza el valor de un campo no controlado sin mandar el cursor al final. */
export function setInputValue(input: HTMLInputElement | HTMLTextAreaElement, clean: string) {
  if (input.value === clean) return;
  const removed = input.value.length - clean.length;
  const caret = Math.max(0, (input.selectionStart ?? clean.length) - removed);
  input.value = clean;
  if (document.activeElement === input) input.setSelectionRange(caret, caret);
}

type TextElement = HTMLInputElement | HTMLTextAreaElement;

/** Props para campos no controlados: limpian al escribir y recortan los bordes al salir. */
export const spaceCleanup = (clean: (value: string) => string = tidySpaces) => ({
  onInput: (event: FormEvent<TextElement>) =>
    setInputValue(event.currentTarget, clean(event.currentTarget.value)),
  onBlur: (event: FocusEvent<TextElement>) =>
    setInputValue(event.currentTarget, clean(event.currentTarget.value).trim()),
});
