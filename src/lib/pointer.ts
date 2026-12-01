/** Raw mouse position, -1..1 on both axes, y up. Consumers damp it themselves. */
export const pointer = { x: 0, y: 0 };

/**
 * Mouse only: touch drags are scrolls, and letting them nudge the camera
 * would read as jitter. Listens on window because the canvas sits under
 * pointer-events: none content.
 */
export function trackPointer(): () => void {
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = 1 - (e.clientY / window.innerHeight) * 2;
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  return () => window.removeEventListener('pointermove', onMove);
}
