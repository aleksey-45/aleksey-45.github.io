import { Link, NavLink } from 'react-router-dom';
import { site } from '../data/site';

export type Theme = 'dark' | 'light';

interface HeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
}

export function Header({ theme, onToggleTheme }: HeaderProps) {
  return (
    <header className="site-header">
      <div className="wrap header__inner">
        <Link className="brand" to="/" aria-label={`${site.name} 首页`}>
          <svg
            className="brand__mark"
            viewBox="0 0 20 20"
            width="40"
            height="40"
            aria-hidden="true"
          >
            <circle className="brand__outer" cx="10" cy="10" r="9" />
            <circle className="brand__inner" cx="12.6" cy="10" r="7.5" />
          </svg>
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
          <a href={site.zhihu} target="_blank" rel="noreferrer">
            知乎
          </a>
          <label className="theme-slider" aria-label="切换日间/夜间主题">
            <input
              type="checkbox"
              className="theme-slider__input"
              checked={theme === 'dark'}
              onChange={onToggleTheme}
              aria-label="夜间模式"
            />
            <span className="theme-slider__label theme-slider__label--day" aria-hidden="true">日出行</span>
            <span className="theme-slider__track" aria-hidden="true">
              <span className="theme-slider__thumb" />
            </span>
            <span className="theme-slider__label theme-slider__label--night" aria-hidden="true">夜坐吟</span>
          </label>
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
          <a href={site.zhihu} target="_blank" rel="noreferrer">
            知乎
          </a>
          <Link to="/">TOP</Link>
        </span>
      </div>
    </footer>
  );
}
