// Injects the server-rendered app into dist/index.html so the page is fully
// readable with JS disabled. Runs after `vite build` and `vite build --ssr`.
import { readFile, writeFile, rm } from 'node:fs/promises';

const { render } = await import('../dist-ssr/entry-server.js');
const file = new URL('../dist/index.html', import.meta.url);
const html = await readFile(file, 'utf8');

if (!html.includes('<!--app-->')) {
  throw new Error('prerender: <!--app--> marker missing from dist/index.html');
}

await writeFile(file, html.replace('<!--app-->', render()));
await rm(new URL('../dist-ssr', import.meta.url), { recursive: true });
console.log('prerender: dist/index.html written');
