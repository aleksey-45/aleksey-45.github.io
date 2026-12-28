import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { Footer, Header, type Theme } from './components/Layout';
import { getPostMeta } from './content';
import { site } from './data/site';

const Home = lazy(() => import('./pages/Home'));
const Blog = lazy(() => import('./pages/Blog'));
const Post = lazy(() => import('./pages/Post'));

function RouteFallback() {
  return (
    <main className="wrap route-fallback">
      <p role="status">加载中…</p>
    </main>
  );
}

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: 'auto', block: 'start' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function AppRoutes() {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = window.localStorage.getItem('theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const { pathname } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tag = searchParams.get('tag') ?? '';
  const setTag = (next: string) => {
    if (next) setSearchParams({ tag: next }, { replace: true });
    else setSearchParams({}, { replace: true });
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    const root = document.documentElement;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
      return;
    }
    if (root.classList.contains('theme-swapping')) return;
    root.classList.add('theme-swapping');
    window.setTimeout(() => {
      setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => root.classList.remove('theme-swapping'));
      });
    }, 220);
  };

  useEffect(() => {
    if (pathname === '/') document.title = site.name;
    else if (pathname === '/blog') document.title = tag ? `${tag} / 文章 / ${site.name}` : `文章 / ${site.name}`;
    else {
      const post = getPostMeta(pathname.replace(/^\/blog\//, ''));
      document.title = post ? `${post.title} / ${site.name}` : `文章 / ${site.name}`;
    }
  }, [pathname, tag]);

  return (
    <>
      <ScrollManager />
      <Header theme={theme} onToggleTheme={toggleTheme} />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/blog" element={<Blog tag={tag} onTagChange={setTag} />} />
          <Route path="/blog/:slug" element={<Post />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </Suspense>
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
