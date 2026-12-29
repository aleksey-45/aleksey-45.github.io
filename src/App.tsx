import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { Footer, Header, type Theme } from './components/Layout';
import { getPostMeta } from './content';
import { site } from './data/site';
import { applyPageMeta } from './lib/meta';
import Home from './pages/Home';

const Blog = lazy(() => import('./pages/Blog'));
const Post = lazy(() => import('./pages/Post'));
const NotFound = lazy(() => import('./pages/NotFound'));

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
    if (pathname === '/' || pathname === '/index.html') {
      applyPageMeta({
        title: site.name,
        description: `${site.name} — ${site.description}`,
        canonical: `${site.url}/`,
      });
      return;
    }
    if (pathname === '/blog') {
      applyPageMeta({
        title: tag ? `${tag} / 文章 / ${site.name}` : `文章 / ${site.name}`,
        description: tag ? `${tag} 标签下的文章。` : 'RoFtaCD 的全部文章，按标签筛选。',
        canonical: `${site.url}/blog${tag ? `?tag=${encodeURIComponent(tag)}` : ''}`,
      });
      return;
    }
    const slug = pathname.replace(/^\/blog\//, '');
    const post = pathname.startsWith('/blog/') ? getPostMeta(slug) : undefined;
    if (post) {
      applyPageMeta({
        title: `${post.title} / ${site.name}`,
        description: post.description || site.description,
        canonical: `${site.url}/blog/${post.slug}`,
        type: 'article',
        publishedTime: post.date,
        tags: post.tags,
      });
      return;
    }
    applyPageMeta({
      title: `页面不存在 / ${site.name}`,
      description: site.description,
      noindex: true,
    });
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
          <Route path="*" element={<NotFound />} />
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
