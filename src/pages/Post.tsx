import { useEffect, useMemo, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import 'katex/dist/katex.min.css';
import { formatDate, getPost, posts } from '../content';
import { renderMarkdown } from '../lib/markdown';
import { site } from '../data/site';

export default function Post() {
  const { slug = '' } = useParams<{ slug: string }>();
  const post = getPost(slug);
  const progressRef = useRef<HTMLDivElement>(null);
  const { html, headings } = useMemo(
    () => (post ? renderMarkdown(post.body) : { html: '', headings: [] }),
    [post],
  );

  useEffect(() => {
    if (!headings.length) return undefined;
    const headingEls = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => el !== null);
    if (!headingEls.length) return undefined;

    const update = () => {
      const offset = window.innerHeight * 0.3;
      let active = headingEls[0].id;
      for (const el of headingEls) {
        if (el.getBoundingClientRect().top <= offset) active = el.id;
        else break;
      }
      document.querySelectorAll<HTMLAnchorElement>('.toc a').forEach((a) => {
        if (a.getAttribute('href') === `#${active}`) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [headings, slug]);

  useEffect(() => {
    const el = progressRef.current;
    if (!el) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      el.style.transform = 'scaleX(1)';
      return undefined;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      el.style.transform = `scaleX(${ratio})`;
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [slug]);

  if (!post) {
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

  const idx = posts.findIndex((p) => p.slug === slug);
  const newer = idx > 0 ? posts[idx - 1] : null;
  const older = idx < posts.length - 1 ? posts[idx + 1] : null;

  return (
    <main className="wrap post-page post-page--article" key={slug}>
      <div className="read-progress" aria-hidden="true">
        <span ref={progressRef} />
      </div>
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
