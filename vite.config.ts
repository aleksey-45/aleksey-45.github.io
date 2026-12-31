import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const VIRTUAL_ID = 'virtual:post-meta';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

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

function readingMinutes(body: string): number {
  const cjk = (body.match(/[\u3400-\u9fff]/g) ?? []).length;
  const words = body.replace(/[\u3400-\u9fff]/g, ' ').match(/[A-Za-z0-9]+/g)?.length ?? 0;
  return Math.max(1, Math.round(cjk / 300 + words / 200));
}

function slugOf(file: string): string {
  return file.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');
}

function readPostMetas(postsDir: string): Array<{
  slug: string;
  title: string;
  description: string;
  date: string;
  tags: string[];
  minutes: number;
  password: string;
  author: string;
}> {
  const files = fs
    .readdirSync(postsDir)
    .filter((f) => f.endsWith('.md'))
    .sort();
  return files
    .map((f) => {
      const raw = fs.readFileSync(path.join(postsDir, f), 'utf8');
      const { data, body } = parseFrontmatter(raw);
      const rawTags = data.tags;
      const tags = Array.isArray(rawTags) ? rawTags : rawTags ? [rawTags] : [];
      return {
        slug: slugOf(f),
        title: typeof data.title === 'string' ? data.title : slugOf(f),
        description: typeof data.description === 'string' ? data.description : '',
        date: typeof data.date === 'string' ? data.date : '',
        tags,
        minutes: readingMinutes(body),
        password: typeof data.password === 'string' ? data.password : '',
        author: typeof data.author === 'string' ? data.author : '',
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

const SITE_URL = 'https://aleksey-45.github.io';
const SITE_NAME = "RoFtaCD's Blog";
const SITE_DESC = '只有黑白灰的个人博客。';

function xmlEscape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function feedsAndSitemapPlugin(): Plugin {
  const postsDir = path.resolve(__dirname, 'src/content/posts');
  return {
    name: 'feeds-and-sitemap',
    closeBundle() {
      const posts = readPostMetas(postsDir);
      const base = SITE_URL.replace(/\/$/, '');
      const lastBuildDate = posts[0]?.date
        ? new Date(`${posts[0].date}T00:00:00+08:00`).toUTCString()
        : new Date().toUTCString();

      const rssItems = posts
        .filter((p) => !p.password)
        .map((p) => {
          const url = `${base}/blog/${p.slug}`;
          const pubDate = p.date ? new Date(`${p.date}T00:00:00+08:00`).toUTCString() : '';
          return [
            '    <item>',
            `      <title>${xmlEscape(p.title)}</title>`,
            `      <link>${xmlEscape(url)}</link>`,
            `      <guid isPermaLink="true">${xmlEscape(url)}</guid>`,
            `      <pubDate>${xmlEscape(pubDate)}</pubDate>`,
            `      <description>${xmlEscape(p.description)}</description>`,
            ...p.tags.map((t) => `      <category>${xmlEscape(t)}</category>`),
            '    </item>',
          ].join('\n');
        })
        .join('\n');

      const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xmlEscape(SITE_NAME)}</title>
    <link>${xmlEscape(base)}/</link>
    <description>${xmlEscape(SITE_DESC)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${xmlEscape(lastBuildDate)}</lastBuildDate>
    <atom:link href="${xmlEscape(base)}/rss.xml" rel="self" type="application/rss+xml" />
${rssItems}
  </channel>
</rss>
`;

      const sitemapEntries = [
        { loc: `${base}/`, lastmod: posts[0]?.date ?? '' },
        { loc: `${base}/blog`, lastmod: posts[0]?.date ?? '' },
        ...posts
          .filter((p) => !p.password)
          .map((p) => ({ loc: `${base}/blog/${p.slug}`, lastmod: p.date })),
      ];
      const sitemapUrls = sitemapEntries
        .map((u) =>
          [
            '  <url>',
            `    <loc>${xmlEscape(u.loc)}</loc>`,
            ...(u.lastmod ? [`    <lastmod>${xmlEscape(u.lastmod)}</lastmod>`] : []),
            '  </url>',
          ].join('\n')
        )
        .join('\n');
      const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls}
</urlset>
`;

      const robots = `User-agent: *
Allow: /

Sitemap: ${base}/sitemap.xml
`;

      const outDir = path.resolve('dist');
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, 'rss.xml'), rss, 'utf8');
      fs.writeFileSync(path.join(outDir, 'sitemap.xml'), sitemap, 'utf8');
      fs.writeFileSync(path.join(outDir, 'robots.txt'), robots, 'utf8');
    },
  };
}

// Provide post metadata as a tiny virtual module. Article bodies are loaded
// on demand by `loadPost`, so the entry bundle never carries all Markdown.
function postMetaPlugin(): Plugin {
  const postsDir = path.resolve(__dirname, 'src/content/posts');
  return {
    name: 'post-meta',
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
      return undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      return `export default ${JSON.stringify(readPostMetas(postsDir))};`;
    },
    handleHotUpdate({ file, server }) {
      if (file.startsWith(postsDir) && file.endsWith('.md')) {
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
        return [];
      }
      return undefined;
    },
    configureServer(server) {
      server.watcher.on('change', (file) => {
        if (file.startsWith(postsDir) && file.endsWith('.md')) {
          const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
          if (mod) server.moduleGraph.invalidateModule(mod);
        }
      });
    },
  };
}

// KaTeX ships woff2, woff and ttf for every face; modern browsers only need
// woff2. Keep the stylesheet's rules, trim each @font-face to its woff2 URL.
function katexCssWoff2Plugin(): Plugin {
  return {
    name: 'katex-css-woff2',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replace(/\\/g, '/').endsWith('/katex/dist/katex.min.css')) return null;
      const trimmed = code.replace(/@font-face\{([^}]*)\}/g, (block, body: string) => {
        const woff2 = /url\(fonts\/[^)]+\.woff2\) format\("woff2"\)/.exec(body);
        if (!woff2) return block;
        return `@font-face{${body.replace(/src:[^;}]+/, `src:${woff2[0]}`)}}`;
      });
      return { code: trimmed, map: null };
    },
  };
}

export default defineConfig({
  plugins: [react(), postMetaPlugin(), katexCssWoff2Plugin(), feedsAndSitemapPlugin()],
  base: '/',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('react-router')) return 'router';
          if (id.includes('react-dom') || id.includes('react')) return 'react';
          if (id.includes('marked-katex-extension') || id.includes('katex')) return 'katex';
          if (id.includes('marked')) return 'markdown';
          // Let Rollup give each dynamically imported grammar its own chunk.
          if (/highlight\.js\/(?:es|lib)\/languages\//.test(id)) return undefined;
          if (/highlight\.js\/(?:es|lib)\/core/.test(id)) return 'highlight';
          return 'vendor';
        },
      },
    },
  },
});
