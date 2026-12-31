import type { APIRoute } from 'astro';
import { languages, localizePath, type Lang } from '../../i18n/ui';
import { getDirectors } from '../../lib/directors';
import { slugOf } from '../../lib/movies';

export const getStaticPaths = () => Object.keys(languages).map(lang => ({ params: { lang } }));

// Keep prose and link labels, without Markdown formatting or hard line wraps.
function prose(...parts: (string | undefined)[]) {
  return parts.filter(Boolean).join('\n\n')
    .replace(/<!--[^]*?-->/g, '')
    .replace(/^\s*(?:#+|[-*>])\s+/gm, '\n')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ').trim();
}

export const GET: APIRoute = async ({ params }) => {
  const lang = params.lang as Lang;
  const studies: Record<string, string> = {};
  for (const { slug, entry, films } of await getDirectors(lang)) {
    if (entry) {
      studies[localizePath(`/directors/${slug}/`, lang)] = prose(entry.data.worldview, entry.body);
    }
    for (const film of films) {
      studies[localizePath(`/films/${slugOf(film)}/`, lang)] = prose(
        film.data.logline, film.data.frameCaption, film.body, ...film.data.connections.map(c => c.note)
      );
    }
  }
  return Response.json(studies);
};
