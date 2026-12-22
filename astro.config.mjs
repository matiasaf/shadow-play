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
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'es'],
    routing: {
      // English lives at the root (/), Spanish under /es.
      prefixDefaultLocale: false,
    },
  },
});
