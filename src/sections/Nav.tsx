import { navLinks } from '../content';

export function Nav() {
  return (
    <header className="nav">
      <a className="nav__mark" href="#hero">
        Claude
      </a>
      <nav aria-label="Sections">
        <ul className="nav__links">
          {navLinks.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
