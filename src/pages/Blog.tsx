import { Link } from 'react-router-dom';
import { allTags, formatDate, posts } from '../content';

interface BlogProps {
  tag: string;
  onTagChange: (tag: string) => void;
}

export default function Blog({ tag, onTagChange }: BlogProps) {
  const visible = tag ? posts.filter((p) => p.tags.includes(tag)) : posts;
  return (
    <main className="wrap blog blog-page">
      <header className="blog__head">
        <h1>文章</h1>
      </header>

      <nav className="blog__filters" aria-label="按标签筛选">
        <ul className="filters">
          <li>
            <button
              type="button"
              className="filter-chip"
              aria-pressed={!tag}
              onClick={() => onTagChange('')}
            >
              全部
              <span className="filter-chip__count">{posts.length}</span>
            </button>
          </li>
          {allTags.map((t) => (
            <li key={t}>
              <button
                type="button"
                className="filter-chip"
                aria-pressed={tag === t}
                onClick={() => onTagChange(t)}
              >
                {t}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <ol className="entries" key={tag || 'all'}>
        {visible.map((p) => (
          <li key={p.slug} className="entry-reveal">
            <Link className="entry" to={`/blog/${p.slug}`}>
              <h2>{p.title}</h2>
              <p>{p.description}</p>
            </Link>
            <dl className="meta-list entry__meta">
              <div>
                <dd>
                  <time dateTime={p.date}>{formatDate(p.date)}</time>
                </dd>
              </div>
              <div>
                <dd className="meta-tags">
                  {p.tags.map((t) => (
                    <button
                      type="button"
                      key={t}
                      className="tag"
                      onClick={() => onTagChange(t)}
                    >
                      {t}
                    </button>
                  ))}
                </dd>
              </div>
              <div>
                <dd>{p.minutes} 分钟</dd>
              </div>
            </dl>
          </li>
        ))}
        {visible.length === 0 && (
          <li className="entries__empty entry-reveal">
            <h2>暂无文章</h2>
            <p>这个标签下还没有内容。</p>
          </li>
        )}
      </ol>
    </main>
  );
}
