export interface Post {
  slug: string;
  title: string;
  description: string;
  date: string;
  tags: string[];
  body: string;
}

const modules = import.meta.glob('./posts/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

function parseFrontmatter(raw: string): { data: Record<string, string | string[]>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!match) return { data: {}, body: raw };
  const data: Record<string, string | string[]> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (value.startsWith('[') && value.endsWith(']')) {
      data[key] = value
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^"|"$/g, ''))
        .filter(Boolean);
    } else {
      data[key] = value;
    }
  }
  return { data, body: match[2] };
}

export const posts: Post[] = Object.entries(modules)
  .map(([path, raw]) => {
    const { data, body } = parseFrontmatter(raw);
    const slug = path
      .split('/')
      .pop()!
      .replace(/\.md$/, '')
      .replace(/^\d{4}-\d{2}-\d{2}-/, '');
    const rawTags = data.tags;
    return {
      slug,
      title: typeof data.title === 'string' ? data.title : slug,
      description: typeof data.description === 'string' ? data.description : '',
      date: typeof data.date === 'string' ? data.date : '',
      tags: Array.isArray(rawTags) ? rawTags : rawTags ? [rawTags] : [],
      body,
    };
  })
  .sort((a, b) => (a.date < b.date ? 1 : -1));

export const allTags: string[] = [...new Set(posts.flatMap((p) => p.tags))];

export function getPost(slug: string): Post | undefined {
  return posts.find((p) => p.slug === slug);
}

export function formatDate(date: string): string {
  return date ? date.replaceAll('-', '.') : '';
}
