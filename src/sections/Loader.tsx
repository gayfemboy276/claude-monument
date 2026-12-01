/** 0..1. Written as a custom property so the bar animates without React renders. */
export const setLoadProgress = (n: number): void =>
  document.documentElement.style.setProperty('--load', n.toFixed(3));

// Sits inside the aria-hidden stage: the content is already readable while
// the scene warms up, so there is nothing to announce.
export function Loader() {
  return (
    <div className="loader">
      <span className="loader__label">Rendering</span>
      <span className="loader__track">
        <span className="loader__bar" />
      </span>
    </div>
  );
}
