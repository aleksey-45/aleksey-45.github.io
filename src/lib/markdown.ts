import { Marked, type Tokens } from 'marked';
import markedKatex from 'marked-katex-extension';
import hljs from 'highlight.js/lib/common';

export interface Heading {
  id: string;
  text: string;
  depth: 2 | 3;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function renderMarkdown(body: string): { html: string; headings: Heading[] } {
  const headings: Heading[] = [];
  const marked = new Marked(
    markedKatex({ throwOnError: false, nonStandard: true }),
    {
      renderer: {
        code({ text, lang }: Tokens.Code) {
          const language = lang && hljs.getLanguage(lang) ? lang : '';
          const highlighted = language
            ? hljs.highlight(text, { language }).value
            : escapeHtml(text);
          const className = language ? `hljs language-${language}` : 'hljs';
          return `<pre><code class="${className}">${highlighted}</code></pre>`;
        },
        heading({ tokens, depth }: Tokens.Heading) {
          const inner = this.parser.parseInline(tokens);
          if (depth !== 2 && depth !== 3) return `<h${depth}>${inner}</h${depth}>`;
          const id = `section-${headings.length + 1}`;
          const text = inner.replace(/<[^>]+>/g, '');
          headings.push({ id, text, depth });
          return `<h${depth} id="${id}">${inner}<a class="heading-anchor" href="#${id}" aria-label="链接到 ${text}">#</a></h${depth}>`;
        },
      },
    },
  );
  const html = marked.parse(body) as string;
  return { html, headings };
}
