export interface PageMeta {
  title: string;
  description: string;
  canonical?: string;
  type?: 'website' | 'article';
  publishedTime?: string;
  tags?: string[];
  noindex?: boolean;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMeta(attr: 'name' | 'property', key: string) {
  const el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (el) el.remove();
}

export function applyPageMeta(meta: PageMeta) {
  document.title = meta.title;
  const type = meta.type ?? 'website';

  upsertMeta('name', 'description', meta.description);
  upsertMeta('property', 'og:site_name', "RoFtaCD's Blog");
  upsertMeta('property', 'og:type', type);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('name', 'twitter:card', 'summary');
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);

  if (meta.canonical) {
    upsertMeta('property', 'og:url', meta.canonical);
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    link.href = meta.canonical;
  } else {
    removeMeta('property', 'og:url');
    document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.remove();
  }

  if (type === 'article' && meta.publishedTime) {
    upsertMeta('property', 'article:published_time', meta.publishedTime);
  } else {
    removeMeta('property', 'article:published_time');
  }

  if (type === 'article' && meta.tags?.length) {
    upsertMeta('property', 'article:tag', meta.tags.join(','));
  } else {
    removeMeta('property', 'article:tag');
  }

  if (meta.noindex) upsertMeta('name', 'robots', 'noindex');
  else removeMeta('name', 'robots');
}
