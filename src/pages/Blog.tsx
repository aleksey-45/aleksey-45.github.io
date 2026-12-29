import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { allTags, formatDate, posts } from '../content';
import '../styles/blog.css';
import '../styles/motion.css';

interface BlogProps {
  tag: string;
  onTagChange: (tag: string) => void;
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export default function Blog({ tag, onTagChange }: BlogProps) {
  const [query, setQuery] = useState('');
  const asideRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const visible = useMemo(() => {
    const byTag = tag ? posts.filter((p) => p.tags.includes(tag)) : posts;
    const q = normalize(query);
    if (!q) return byTag;
    const terms = q.split(/\s+/).filter(Boolean);
    return byTag.filter((p) => {
      const haystack = normalize(`${p.title} ${p.description} ${p.tags.join(' ')}`);
      return terms.every((t) => haystack.includes(t));
    });
  }, [tag, query]);

  const months = useMemo(() => {
    const map = new Map<string, { key: string; label: string; list: typeof posts }>();
    for (const p of posts) {
      const year = p.date.slice(0, 4) || '未知';
      const month = p.date.slice(5, 7) || '00';
      const key = `${year}-${month}`;
      const entry = map.get(key) ?? {
        key,
        label: `${year}年${month === '00' ? '' : `${Number(month)}月`}`,
        list: [],
      };
      entry.list.push(p);
      map.set(key, entry);
    }
    return [...map.values()].sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
  }, []);

  const [openMonths, setOpenMonths] = useState<Set<string>>(
    () => new Set(months.length ? [months[0].key] : []),
  );
  const toggleMonth = (key: string) => {
    setOpenMonths((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const searching = normalize(query).length > 0;

  // Keep the archive sidebar top aligned with the search box.
  useLayoutEffect(() => {
    const aside = asideRef.current;
    const search = searchRef.current;
    if (!aside || !search) return undefined;
    const align = () => {
      const wrapLeft = aside.parentElement?.getBoundingClientRect().top ?? 0;
      const top = search.getBoundingClientRect().top - wrapLeft - 40;
      aside.style.marginTop = `${Math.max(0, Math.round(top))}px`;
    };
    align();
    const ro = new ResizeObserver(align);
    ro.observe(search);
    window.addEventListener('resize', align);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', align);
    };
  }, []);

  return (
    <main className="wrap blog blog-page">
      <div className="blog__layout">
        <div className="blog__main">
          <header className="blog__head">
            <h1>文章</h1>
          </header>

          <div className="blog__search">
            <label className="blog__search-label" htmlFor="blog-search-input">
              搜索文章
            </label>
            <input
              id="blog-search-input"
              ref={searchRef}
              className="blog__search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索文章"
              aria-label="搜索文章"
              autoComplete="off"
              spellCheck={false}
            />
            {searching && (
              <button
                type="button"
                className="blog__search-clear"
                onClick={() => setQuery('')}
                aria-label="清除搜索"
              >
                清除
              </button>
            )}
          </div>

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

          <ol className="entries" key={`${tag || 'all'}|${searching ? query : ''}`}>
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
                <h2>没有匹配的文章</h2>
              </li>
            )}
          </ol>
        </div>

        <aside className="blog__aside" ref={asideRef} aria-label="归档">
          {months.map(({ key, label, list }) => {
            const isOpen = openMonths.has(key);
            return (
              <div className="archive__month" key={key}>
                <button
                  type="button"
                  className="archive__month-title"
                  aria-expanded={isOpen}
                  onClick={() => toggleMonth(key)}
                >
                  {label}
                  <span className="archive__count">{list.length}</span>
                </button>
                <div className={`archive__collapse${isOpen ? ' is-open' : ''}`}>
                  <ol className="archive__list">
                    {list.map((p) => (
                      <li key={p.slug} className="archive__item">
                        <Link to={`/blog/${p.slug}`}>{p.title}</Link>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            );
          })}
        </aside>
      </div>
    </main>
  );
}
