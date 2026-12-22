// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://emanuelumbelino.github.io',
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  // English moved to the root; keep old /en/ links working.
  redirects: { '/en': '/' },
  i18n: {
    locales: ['en', 'pt'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
