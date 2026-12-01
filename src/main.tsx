import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App';
import 'lenis/dist/lenis.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/nav.css';
import './styles/sections.css';
import './styles/rail.css';
import './styles/loader.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root missing from index.html');

const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

// Production HTML is prerendered (scripts/prerender.mjs); dev serves an empty root.
if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);

// First paint uses metric-matched system fonts so LCP never waits on a webfont.
// The subsets are preloaded in index.html; swap once all three are decoded.
Promise.all(
  ['400 1em "Inter Tight"', '500 1em "Inter Tight"', '400 1em "Instrument Serif"'].map((f) =>
    document.fonts.load(f),
  ),
)
  .then(() => document.documentElement.classList.add('fonts'))
  .catch(() => {
    // Font fetch failed: keep the system fallbacks, the page is fully usable.
  });
