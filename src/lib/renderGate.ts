/**
 * Tracks whether a render is worth doing: the element is on screen and the tab
 * is visible. The canvas is position: fixed so it is normally always on
 * screen; the observer still guards embeds and odd layouts for free.
 */
export function createRenderGate(el: Element) {
  let onscreen = true;
  let visible = !document.hidden;

  const io = new IntersectionObserver((entries) => {
    onscreen = entries[entries.length - 1]?.isIntersecting ?? true;
  });
  io.observe(el);

  const onVisibility = () => {
    visible = !document.hidden;
  };
  document.addEventListener('visibilitychange', onVisibility);

  return {
    active: () => onscreen && visible,
    dispose: () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
