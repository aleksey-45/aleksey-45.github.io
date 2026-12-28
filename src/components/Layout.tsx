import { Link, NavLink } from 'react-router-dom';
import { site } from '../data/site';

export function Header() {
  return (
    <header className="site-header">
      <div className="wrap header__inner">
        <Link className="brand" to="/" aria-label={`${site.name} 首页`}>
          <span className="brand__dot" aria-hidden="true" />
          <span>{site.name}</span>
        </Link>
        <nav className="nav" aria-label="主导航">
          <NavLink to="/" end>
            HOME
          </NavLink>
          <NavLink to="/blog">BLOG</NavLink>
          <Link to="/#about">ABOUT</Link>
          <a href={site.github} target="_blank" rel="noreferrer">
            GITHUB
          </a>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap footer__inner">
        <span>
          © {site.year} {site.name}
        </span>
        <span className="footer__links">
          <a href="/archive/index.html">ARCHIVE</a>
          <a href={site.github} target="_blank" rel="noreferrer">
            GITHUB
          </a>
          <Link to="/">TOP</Link>
        </span>
        <span>BLACK · WHITE · GRAY</span>
      </div>
    </footer>
  );
}
