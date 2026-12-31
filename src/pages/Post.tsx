import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatDate, getPostMeta, loadPost, posts, type Post as PostData, type PostMeta } from '../content';
import type { Heading } from '../lib/markdown';
import { site } from '../data/site';
import '../styles/post.css';
import '../styles/motion.css';

interface Rendered {
  post: PostData;
  html: string;
  headings: Heading[];
}

const renderedCache = new Map<string, Rendered>();

async function derivePassword(value: string, salt: BufferSource, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(value),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    256,
  );
  const bytes = new Uint8Array(bits);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function verifyPassword(value: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2-sha256') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations <= 0) return false;
  const saltBytes = Uint8Array.from(atob(parts[2]), (c) => c.charCodeAt(0));
  const salt = saltBytes.buffer as ArrayBuffer;
  const derived = await derivePassword(value, salt, iterations);
  return derived === parts[3];
}

function PostLock({ passwordHash, onUnlock }: { passwordHash: string; onUnlock: () => void }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!value || checking) return;
    setChecking(true);
    setError('');
    try {
      const ok = await verifyPassword(value, passwordHash);
      if (ok) onUnlock();
      else setError('密码不对。');
    } catch {
      setError('当前环境无法校验密码。');
    }
    setChecking(false);
  };

  return (
    <section className="post-lock" aria-label="密码保护">
      <h2 className="post-lock__title">这篇文章有密码保护</h2>
      <p className="post-lock__hint">输入密码后查看正文</p>
      <form className="post-lock__form" onSubmit={onSubmit}>
        <label className="post-lock__label" htmlFor="post-lock-input">
          密码
        </label>
        <input
          id="post-lock-input"
          className="post-lock__input"
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
        <button type="submit" className="post-lock__submit" disabled={checking || !value}>
          {checking ? '验证中…' : '解锁'}
        </button>
      </form>
      {error && (
        <p className="post-lock__error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function PostMetaList({ post }: { post: PostMeta }) {
  return (
    <dl className="meta-list post__meta">
      <div>
        <dd>
          <time dateTime={post.date}>{formatDate(post.date)}</time>
        </dd>
      </div>
      <div>
        <dd className="meta-tags">
          {post.tags.map((t) => (
            <Link className="tag" key={t} to={`/blog?tag=${encodeURIComponent(t)}`}>
              {t}
            </Link>
          ))}
        </dd>
      </div>
      <div>
        <dd>{post.minutes} 分钟</dd>
      </div>
      <div>
        <dd>{site.author}</dd>
      </div>
    </dl>
  );
}

export default function Post() {
  const { slug = '' } = useParams<{ slug: string }>();
  const meta = getPostMeta(slug);
  const [rendered, setRendered] = useState<Rendered | null>(() => {
    const entry = renderedCache.get(slug);
    return entry && entry.post.slug === slug ? entry : null;
  });
  const [missing, setMissing] = useState(() => !meta);
  const [unlockedSlug, setUnlockedSlug] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<{ src: string; alt: string } | null>(null);
  const locked = !!meta?.password && unlockedSlug !== slug;

  useEffect(() => {
    if (!getPostMeta(slug)) {
      setRendered(null);
      setMissing(true);
      return undefined;
    }
    if (meta?.password && unlockedSlug !== slug) {
      setRendered(null);
      setMissing(false);
      return undefined;
    }
    const cached = renderedCache.get(slug);
    if (cached) {
      setRendered(cached);
      setMissing(false);
      return undefined;
    }
    let cancelled = false;
    setRendered(null);
    setMissing(false);
    (async () => {
      const [post, markdown] = await Promise.all([
        loadPost(slug),
        import('../lib/markdown'),
      ]);
      if (!post) {
        if (!cancelled) setMissing(true);
        return;
      }
      const { html, headings } = await markdown.renderMarkdown(post.body);
      const entry: Rendered = { post, html, headings };
      renderedCache.set(slug, entry);
      if (!cancelled) setRendered(entry);
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, unlockedSlug]);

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

  // Code copy buttons + image lightbox inside the rendered article.
  useEffect(() => {
    if (!current) return undefined;
    const prose = document.querySelector<HTMLElement>('.post .prose');
    if (!prose) return undefined;

    const onClick = async (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const copyBtn = target.closest<HTMLButtonElement>('[data-code-copy]');
      if (copyBtn) {
        const code = copyBtn.closest('.code-block')?.querySelector('pre code');
        if (!code) return;
        const text = code.textContent ?? '';
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', 'true');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        const original = copyBtn.textContent;
        copyBtn.textContent = '已复制';
        copyBtn.classList.add('is-copied');
        window.setTimeout(() => {
          copyBtn.textContent = original;
          copyBtn.classList.remove('is-copied');
        }, 1600);
        return;
      }

      const img = target.closest<HTMLImageElement>('img[data-zoomable]');
      if (img) {
        setLightboxSrc({ src: img.currentSrc || img.src, alt: img.alt });
      }
    };

    prose.addEventListener('click', onClick);
    return () => prose.removeEventListener('click', onClick);
  }, [current]);

  useEffect(() => {
    if (!lightboxSrc) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxSrc(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxSrc]);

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

  if (locked && meta) {
    return (
      <main className="wrap post-page post-page--article post-page--locked" key={slug}>
        <article className="post">
          <Link className="post__back" to="/blog">
            <span className="post__back-arrow" aria-hidden="true">←</span>
            <span className="post__back-label post__back-label--full">返回文章列表</span>
            <span className="post__back-label post__back-label--short">返回</span>
          </Link>
          <header className="post__header">
            <h1 className="post__title">{meta.title}</h1>
            {meta.description && <p className="post__desc">{meta.description}</p>}
            <PostMetaList post={meta} />
          </header>
          <PostLock passwordHash={meta.password} onUnlock={() => setUnlockedSlug(slug)} />
        </article>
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
          {post.description && <p className="post__desc">{post.description}</p>}
          <PostMetaList post={post} />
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

      {lightboxSrc && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="图片预览"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxSrc(null);
          }}
        >
          <button
            type="button"
            className="lightbox__close"
            onClick={() => setLightboxSrc(null)}
          >
            关闭
          </button>
          <img className="lightbox__img" src={lightboxSrc.src} alt={lightboxSrc.alt} />
        </div>
      )}
    </main>
  );
}
