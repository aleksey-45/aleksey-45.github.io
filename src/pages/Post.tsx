import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatDate, getPostMeta, loadPost, posts, type Post as PostData } from '../content';
import type { Heading } from '../lib/markdown';
import { site } from '../data/site';

interface Rendered {
  post: PostData;
  html: string;
  headings: Heading[];
}

const renderedCache = new Map<string, Rendered>();

export default function Post() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [rendered, setRendered] = useState<Rendered | null>(() => renderedCache.get(slug) ?? null);
  const [missing, setMissing] = useState(() => !getPostMeta(slug));

  useEffect(() => {
    const cached = renderedCache.get(slug);
    if (cached) {
      setRendered(cached);
      setMissing(false);
      return undefined;
    }
    if (!getPostMeta(slug)) {
      setRendered(null);
      setMissing(true);
      return undefined;
    }
    let cancelled = false;
    setRendered(null);
    setMissing(false);
    (async () => {
      const [post, markdown] = await Promise.all([
        loadPost(slug),
        import('../lib/markdown'),
        import('katex/dist/katex.min.css'),
      ]);
      if (!post) {
        if (!cancelled) setMissing(true);
        return;
      }
      const { html, headings } = markdown.renderMarkdown(post.body);
      const entry: Rendered = { post, html, headings };
      renderedCache.set(slug, entry);
      if (!cancelled) setRendered(entry);
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const current = rendered && rendered.post.slug === slug ? rendered : null;
  const headings = current?.headings ?? [];

  useEffect(() => {
    if (!headings.length) return undefined;
    const headingEls = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => el !== null);
    if (!headingEls.length) return undefined;
    const tocLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.toc a'));
    let currentId = '';

    const update = () => {
      const offset = window.innerHeight * 0.3;
      let active = headingEls[0].id;
      for (const el of headingEls) {
        if (el.getBoundingClientRect().top <= offset) active = el.id;
        else break;
      }
      if (active === currentId) return;
      currentId = active;
      for (const a of tocLinks) {
        if (a.getAttribute('href') === `#${active}`) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      }
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [headings, slug]);

  if (missing) {
    return (
      <main className="wrap post-page post-page--missing">
        <Link className="post__back" to="/blog">
          <span className="post__back-arrow" aria-hidden="true">←</span>
          <span className="post__back-label post__back-label--full">返回文章列表</span>
          <span className="post__back-label post__back-label--short">返回</span>
        </Link>
        <h1 className="post__title">没有这篇文章</h1>
      </main>
    );
  }

  if (!current) {
    return (
      <main className="wrap post-page post-page--loading">
        <Link className="post__back" to="/blog">
          <span className="post__back-arrow" aria-hidden="true">←</span>
          <span className="post__back-label post__back-label--full">返回文章列表</span>
          <span className="post__back-label post__back-label--short">返回</span>
        </Link>
        <p className="post__loading" role="status">正在加载文章…</p>
      </main>
    );
  }

  const { post, html } = current;
  const idx = posts.findIndex((p) => p.slug === slug);
  const newer = idx > 0 ? posts[idx - 1] : null;
  const older = idx < posts.length - 1 ? posts[idx + 1] : null;

  return (
    <main className="wrap post-page post-page--article" key={slug}>
      <article className="post">
        <Link className="post__back" to="/blog">
          <span className="post__back-arrow" aria-hidden="true">←</span>
          <span className="post__back-label post__back-label--full">返回文章列表</span>
          <span className="post__back-label post__back-label--short">返回</span>
        </Link>
        <header className="post__header">
          <h1 className="post__title">{post.title}</h1>
          <dl className="meta-list post__meta">
            <div>
              <dt>日期</dt>
              <dd>
                <time dateTime={post.date}>{formatDate(post.date)}</time>
              </dd>
            </div>
            <div>
              <dt>标签</dt>
              <dd className="meta-tags">
                {post.tags.map((t) => (
                  <Link className="tag" key={t} to={`/blog?tag=${encodeURIComponent(t)}`}>
                    {t}
                  </Link>
                ))}
              </dd>
            </div>
            <div>
              <dt>时长</dt>
              <dd>{post.minutes} 分钟</dd>
            </div>
            <div>
              <dt>作者</dt>
              <dd>{site.author}</dd>
            </div>
          </dl>
        </header>

        <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />

        <nav className="adjacent post__adjacent" aria-label="文章导航">
          {older ? (
            <Link to={`/blog/${older.slug}`} rel="prev">
              <small>← 更早</small>
              <span>{older.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {newer ? (
            <Link className="adjacent__next" to={`/blog/${newer.slug}`} rel="next">
              <small>更新 →</small>
              <span>{newer.title}</span>
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </article>

      {headings.length > 0 && (
        <nav className="toc post__toc" aria-label="目录">
          <h2>目录</h2>
          <ul>
            {headings.map((h) => (
              <li key={h.id} className={`toc__level-${h.depth}`}>
                <a href={`#${h.id}`}>{h.text}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </main>
  );
}
