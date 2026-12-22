import type { APIRoute } from 'astro';
import { htmlLang, languages, type Lang } from '@/i18n/ui';
import { homePath } from '@/i18n/utils';

// Hand-written sitemap: two home pages linked as hreflang alternates. Kept at the
// old @astrojs/sitemap path so Search Console and robots.txt keep working.
export const GET: APIRoute = ({ site }) => {
  const langs = Object.keys(languages) as Lang[];
  const lastmod = new Date().toISOString();
  const alternates = langs
    .map(
      (l) =>
        `<xhtml:link rel="alternate" hreflang="${htmlLang[l]}" href="${new URL(homePath(l), site)}"/>`,
    )
    .join('');
  const urls = langs
    .map(
      (l) =>
        `<url><loc>${new URL(homePath(l), site)}</loc><lastmod>${lastmod}</lastmod>${alternates}</url>`,
    )
    .join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
