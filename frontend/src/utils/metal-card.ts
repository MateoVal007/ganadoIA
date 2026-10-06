import type { PointerEvent } from 'react';

// Reflejo metálico de las tarjetas de planes: el brillo sigue al puntero y la tarjeta
// se inclina apenas, como una lámina de metal bajo una luz.
const MAX_TILT = 5;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function onPointerMove(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return;
  const card = event.currentTarget;
  const box = card.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width;
  const y = (event.clientY - box.top) / box.height;
  card.style.setProperty('--shine-x', `${(x * 100).toFixed(1)}%`);
  card.style.setProperty('--shine-y', `${(y * 100).toFixed(1)}%`);
  card.dataset.lit = 'true';
  if (prefersReducedMotion()) return;
  const tiltX = (0.5 - y) * MAX_TILT * 2;
  const tiltY = (x - 0.5) * MAX_TILT * 2;
  card.style.transform = `perspective(900px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) translateY(-4px)`;
}

function onPointerLeave(event: PointerEvent<HTMLElement>) {
  const card = event.currentTarget;
  card.style.transform = '';
  delete card.dataset.lit;
}

export const metalCardHandlers = { onPointerMove, onPointerLeave };
