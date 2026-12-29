import { Marked } from 'marked';
import type { LanguageFn } from 'highlight.js';
import type { MarkedExtension, Tokens } from 'marked';
import hljs from 'highlight.js/lib/core';

export interface Heading {
  id: string;
  text: string;
  depth: 1 | 2 | 3;
}

export interface RenderedMarkdown {
  html: string;
  headings: Heading[];
}

const LANGUAGE_ALIASES: Record<string, string> = {
  bash: 'bash',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  c: 'c',
  h: 'c',
  cpp: 'cpp',
  'c++': 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  css: 'css',
  diff: 'diff',
  patch: 'diff',
  gd: 'gdscript',
  gdscript: 'gdscript',
  godot: 'gdscript',
  go: 'go',
  golang: 'go',
  java: 'java',
  javascript: 'javascript',
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  json: 'json',
  markdown: 'markdown',
  md: 'markdown',
  python: 'python',
  py: 'python',
  rust: 'rust',
  rs: 'rust',
  sql: 'sql',
  typescript: 'typescript',
  ts: 'typescript',
  tsx: 'typescript',
  xml: 'xml',
  html: 'xml',
  svg: 'xml',
  yaml: 'yaml',
  yml: 'yaml',
};

const languageLoaders: Record<string, () => Promise<{ default: LanguageFn }>> = {
  bash: () => import('highlight.js/lib/languages/bash'),
  c: () => import('highlight.js/lib/languages/c'),
  cpp: () => import('highlight.js/lib/languages/cpp'),
  css: () => import('highlight.js/lib/languages/css'),
  diff: () => import('highlight.js/lib/languages/diff'),
  gdscript: () => import('./gdscript'),
  go: () => import('highlight.js/lib/languages/go'),
  java: () => import('highlight.js/lib/languages/java'),
  javascript: () => import('highlight.js/lib/languages/javascript'),
  json: () => import('highlight.js/lib/languages/json'),
  markdown: () => import('highlight.js/lib/languages/markdown'),
  python: () => import('highlight.js/lib/languages/python'),
  rust: () => import('highlight.js/lib/languages/rust'),
  sql: () => import('highlight.js/lib/languages/sql'),
  typescript: () => import('highlight.js/lib/languages/typescript'),
  xml: () => import('highlight.js/lib/languages/xml'),
  yaml: () => import('highlight.js/lib/languages/yaml'),
};

const pendingLanguages = new Map<string, Promise<void>>();

function ensureLanguage(canonical: string): Promise<void> {
  if (hljs.getLanguage(canonical)) return Promise.resolve();
  const pending = pendingLanguages.get(canonical);
  if (pending) return pending;
  const loader = languageLoaders[canonical];
  if (!loader) return Promise.resolve();
  const task = loader().then((mod) => {
    hljs.registerLanguage(canonical, mod.default);
  });
  pendingLanguages.set(canonical, task);
  return task;
}

async function loadFenceLanguages(body: string): Promise<void> {
  const langs = new Set<string>();
  for (const match of body.matchAll(/^ {0,3}(?:`{3,}|~{3,})\s*([^\s`~]+)/gm)) {
    const normalized = LANGUAGE_ALIASES[match[1].toLowerCase()] ?? match[1].toLowerCase();
    if (languageLoaders[normalized]) langs.add(normalized);
  }
  await Promise.all([...langs].map(ensureLanguage));
}

function hasMath(body: string): boolean {
  const lines: string[] = [];
  let fence: { char: string; length: number } | null = null;
  for (const line of body.split(/\r?\n/)) {
    if (fence) {
      const close = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line);
      if (close && close[1][0] === fence.char && close[1].length >= fence.length) fence = null;
      continue;
    }
    const open = /^ {0,3}(`{3,}|~{3,})\s*/.exec(line);
    if (open) {
      fence = { char: open[1][0], length: open[1].length };
      continue;
    }
    lines.push(line);
  }
  const stripped = lines.join('\n').replace(/`[^`\n]+`/g, '');
  return /\$\$[\s\S]+?\$\$|\$(?![\s$])[^\n$]+?(?<![\s\\])\$/.test(stripped);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export async function renderMarkdown(body: string): Promise<RenderedMarkdown> {
  const headings: Heading[] = [];
  const [katexExtension] = await Promise.all([
    hasMath(body)
      ? Promise.all([
          import('marked-katex-extension'),
          import('katex/dist/katex.min.css'),
        ]).then(([mod]) => mod.default({ throwOnError: false, nonStandard: true }))
      : undefined,
    loadFenceLanguages(body),
  ]);
  const extensions: MarkedExtension[] = katexExtension ? [katexExtension] : [];
  const marked = new Marked(...extensions, {
    renderer: {
      code({ text, lang }: Tokens.Code) {
        const rawLang = lang ? lang.trim().split(/\s+/)[0] : '';
        const canonical =
          LANGUAGE_ALIASES[rawLang.toLowerCase()] ?? rawLang.toLowerCase();
        const language = canonical && hljs.getLanguage(canonical) ? canonical : '';
        const highlighted = language
          ? hljs.highlight(text, { language }).value
          : escapeHtml(text);
        const className = language ? `hljs language-${language}` : 'hljs';
        const label = language || 'text';
        const html = `<div class="code-block"><div class="code-block__head"><span class="code-block__lang">${escapeHtml(label)}</span><button type="button" class="code-copy" data-code-copy>复制</button></div><pre><code class="${className}">${highlighted}</code></pre></div>`;
        return html;
      },
      heading({ tokens, depth }: Tokens.Heading) {
        const inner = this.parser.parseInline(tokens);
        if (depth < 1 || depth > 3) return `<h${depth}>${inner}</h${depth}>`;
        const level: 1 | 2 | 3 = depth === 1 ? 1 : depth === 2 ? 2 : 3;
        const id = `section-${headings.length + 1}`;
        const text = inner.replace(/<[^>]+>/g, '');
        headings.push({ id, text, depth: level });
        return `<h${depth} id="${id}">${inner}<a class="heading-anchor" href="#${id}" aria-label="链接到 ${text}">#</a></h${depth}>`;
      },
      image({ href, title, text }: Tokens.Image) {
        const alt = escapeHtml(text ?? '');
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
        const caption = text
          ? `<figcaption>${escapeHtml(text)}</figcaption>`
          : '';
        return `<figure class="prose-figure"><img src="${escapeHtml(href)}" alt="${alt}"${titleAttr} loading="lazy" decoding="async" data-zoomable />${caption}</figure>`;
      },
    },
  });
  let html = marked.parse(body, { async: false }) as string;
  html = linkFootnotes(html);
  return { html, headings };
}

function linkFootnotes(html: string): string {
  const counts = new Map<string, number>();
  html = html.replace(
    /<sup class="fn-ref">(\d+)<\/sup>/g,
    (_, num: string) => {
      const count = (counts.get(num) ?? 0) + 1;
      counts.set(num, count);
      const id = `fnref-${num}${count > 1 ? `-${count}` : ''}`;
      return `<sup class="fn-ref" id="${id}"><a href="#fn-${num}" aria-label="脚注 ${num}">${num}</a></sup>`;
    }
  );
  const seen = new Map<string, number>();
  html = html.replace(
    /<li id="fn-(\d+)">([\s\S]*?)<\/li>/gi,
    (_, num: string, inner: string) => {
      const total = counts.get(num) ?? 0;
      const current = (seen.get(num) ?? 0) + 1;
      seen.set(num, current);
      const href = total > 1 ? `#fnref-${num}-${current}` : `#fnref-${num}`;
      const label = total > 1 ? `返回正文引用 ${num}` : `返回正文`;
      return `<li id="fn-${num}">${inner}<a class="fn-back" href="${href}" aria-label="${label}" title="${label}">↩</a></li>`;
    }
  );
  return html;
}
