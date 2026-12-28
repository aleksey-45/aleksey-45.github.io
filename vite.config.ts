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
      const files = fs
        .readdirSync(postsDir)
        .filter((f) => f.endsWith('.md'))
        .sort();
      const metas = files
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
          };
        })
        .sort((a, b) => (a.date < b.date ? 1 : -1));
      return `export default ${JSON.stringify(metas)};`;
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
  };
}

export default defineConfig({
  plugins: [react(), postMetaPlugin()],
  base: '/',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('react-router')) return 'router';
          if (id.includes('react-dom') || id.includes('react')) return 'react';
          if (id.includes('katex') || id.includes('marked')) return 'markdown';
          if (id.includes('highlight.js')) return 'highlight';
          return 'vendor';
        },
      },
    },
  },
});
