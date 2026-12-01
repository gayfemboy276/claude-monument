import { beats, ctas, disclaimer } from './content';
import { Nav } from './sections/Nav';
import { Poster } from './sections/Poster';
import { ProgressRail } from './sections/ProgressRail';
import { Section } from './sections/Section';

export function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Nav />
      <Poster />
      <ProgressRail />
      <main id="main" className="main" tabIndex={-1}>
        {beats.map((beat, i) => (
          <Section key={beat.id} beat={beat} heading={i === 0 ? 'h1' : 'h2'}>
            {beat.id === 'finale' && (
              <div className="ctas">
                <a className="cta cta--primary" href={ctas.primary.href}>
                  {ctas.primary.label}
                </a>
                <a className="cta cta--secondary" href={ctas.secondary.href}>
                  {ctas.secondary.label}
                </a>
              </div>
            )}
          </Section>
        ))}
      </main>
      <footer className="footer">
        <p>{disclaimer}</p>
      </footer>
    </>
  );
}
