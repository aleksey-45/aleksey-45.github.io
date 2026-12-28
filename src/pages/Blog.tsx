import { Link } from 'react-router-dom';
import { allTags, formatDate, posts } from '../content';

interface BlogProps {
  tag: string;
  onTagChange: (tag: string) => void;
}

export default function Blog({ tag, onTagChange }: BlogProps) {
  const visible = tag ? posts.filter((p) => p.tags.includes(tag)) : posts;
  return (
    <main className="wrap blog">
      <div className="blog__head">
        <p className="eyebrow">BLOG</p>
        <h1>文章</h1>
        <p className="blog__lede">
          关于黑白灰、几何与程序的笔记。每一篇是一幅编号构图，按时间倒序排列。
        </p>
      </div>

      <ul className="filters" aria-label="按标签筛选">
        <li>
          <button type="button" aria-pressed={!tag} onClick={() => onTagChange('')}>
            ALL / {String(posts.length).padStart(2, '0')}
          </button>
        </li>
        {allTags.map((t) => (
          <li key={t}>
            <button type="button" aria-pressed={tag === t} onClick={() => onTagChange(t)}>
              {t}
            </button>
          </li>
        ))}
      </ul>

      <ol className="rows posts">
        {visible.map((p, idx) => (
          <li className="row" key={p.slug}>
            <Link className="row__inner link" to={`/blog/${p.slug}`}>
              <span className="row__no">
                NO. {String(visible.length - idx).padStart(3, '0')}
              </span>
              <span>
                <h3 className="row__title">{p.title}</h3>
                <p className="row__desc">{p.description}</p>
              </span>
              <span className="row__meta">
                <span className="tag">{p.tags[0]}</span>
                <time dateTime={p.date}>{formatDate(p.date)}</time>
              </span>
            </Link>
          </li>
        ))}
        {visible.length === 0 && (
          <li className="row">
            <div className="row__inner disabled">
              <span className="row__no">—</span>
              <span>
                <h3 className="row__title">暂无文章</h3>
                <p className="row__desc">这个标签下还没有内容。</p>
              </span>
              <span />
            </div>
          </li>
        )}
      </ol>
    </main>
  );
}
