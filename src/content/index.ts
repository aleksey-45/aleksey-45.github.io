import meta from 'virtual:post-meta';

export interface PostMeta {
  slug: string;
  title: string;
  description: string;
  date: string;
  tags: string[];
  minutes: number;
  password: string;
  author: string;
}

export interface Post extends PostMeta {
  body: string;
}

const bodyLoaders = import.meta.glob('./posts/*.md', {
  query: '?raw',
  import: 'default',
}) as Record<string, () => Promise<string>>;

function slugOf(path: string): string {
  return path
    .split('/')
    .pop()!
    .replace(/\.md$/, '')
    .replace(/^\d{4}-\d{2}-\d{2}-/, '');
}

function parseFrontmatter(raw: string): { body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  return { body: match ? match[2] : raw };
}

const bySlug = new Map<string, string>();
for (const path of Object.keys(bodyLoaders)) bySlug.set(slugOf(path), path);

export const posts: PostMeta[] = meta as PostMeta[];

export const allTags: string[] = [...new Set(posts.flatMap((p) => p.tags))];

export function getPostMeta(slug: string): PostMeta | undefined {
  return posts.find((p) => p.slug === slug);
}

export async function loadPost(slug: string): Promise<Post | undefined> {
  const metaEntry = getPostMeta(slug);
  const path = bySlug.get(slug);
  if (!metaEntry || !path) return undefined;
  const loader = bodyLoaders[path];
  if (!loader) return undefined;
  const raw = await loader();
  const { body } = parseFrontmatter(raw);
  return { ...metaEntry, body };
}

export function formatDate(date: string): string {
  return date ? date.replaceAll('-', '.') : '';
}
