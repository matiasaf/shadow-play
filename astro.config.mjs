// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  // Production URL: the only place to change for a custom domain.
  site: 'https://main.dnmraqkijrcu4.amplifyapp.com',
  integrations: [
    sitemap({
      i18n: { defaultLocale: 'en', locales: { en: 'en', es: 'es' } },
      filter: (page) => !/\/404\/?$/.test(page),
    }),
  ],
  vite: {
    // Only the map imports D3. Without this, the dev server finds it on the first visit to
    // /map/ and reloads every open page, which drops focus and breaks parallel e2e tests.
    optimizeDeps: { include: ['d3'] },
  },
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'es'],
    routing: {
      // English lives at the root (/), Spanish under /es.
      prefixDefaultLocale: false,
    },
  },
});
