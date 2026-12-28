import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { marked } from 'marked';
import markedKatex from 'marked-katex-extension';
import 'katex/dist/katex.min.css';
import { formatDate, getPost, posts } from '../content';

marked.use(markedKatex({ throwOnError: false, nonStandard: true }));

export default function Post() {
  const { slug = '' } = useParams<{ slug: string }>();
  const post = getPost(slug);
  const html = useMemo(() => (post ? (marked.parse(post.body) as string) : ''), [post]);

  if (!post) {
    return (
      <main className="wrap post-page">
        <Link className="post__back" to="/blog">
          ← 返回文章列表
        </Link>
        <h1 className="post__title">没有这篇文章</h1>
      </main>
    );
  }

  const idx = posts.findIndex((p) => p.slug === slug);
  const newer = idx > 0 ? posts[idx - 1] : null;
  const older = idx < posts.length - 1 ? posts[idx + 1] : null;

  return (
    <main className="wrap post-page">
      <article>
        <Link className="post__back" to="/blog">
          ← 返回文章列表
        </Link>
        <header className="post__header">
          <p className="eyebrow">{post.tags.join(' / ') || 'NOTE'}</p>
          <h1 className="post__title">{post.title}</h1>
          <div className="post__meta">
            <time dateTime={post.date}>{formatDate(post.date)}</time>
            <span>RoFtaCD</span>
          </div>
        </header>
        <div className="post__body" dangerouslySetInnerHTML={{ __html: html }} />
      </article>

      <nav className="post__nav" aria-label="文章导航">
        {older ? (
          <Link to={`/blog/${older.slug}`}>
            <span>← 更早</span>
            <strong>{older.title}</strong>
          </Link>
        ) : (
          <span />
        )}
        {newer ? (
          <Link className="next" to={`/blog/${newer.slug}`}>
            <span>更新 →</span>
            <strong>{newer.title}</strong>
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </main>
  );
}
