// Checks the invariants BETWEEN content files that the per-file Zod schemas
// cannot see: en/es pairs, mirrored fields, theme tags, connections, seeds and
// directors.
// Read-only: it reports problems, it never edits content.
//
//   npm run check:content
//
// The parser covers the frontmatter subset this repo uses, not all of YAML.
// Lists may be a flow array of strings (seeds on one line, tags on one or more)
// or a block list; any other shape is an ERROR instead of being silently skipped.

import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT = path.resolve(import.meta.dirname, '..');
const LANGS = ['en', 'es'];
const SCALARS = ['title', 'director', 'year', 'watchedOn', 'rating', 'order', 'name'];

const errors = [];
const warnings = [];
const error = (file, message) => errors.push(`${file}: ${message}`);

/** Reads a plain or quoted scalar, dropping a trailing comment. */
function scalar(raw) {
  const quoted = raw.match(/^(?:'((?:[^']|'')*)'|"((?:[^"\\]|\\.)*)")\s*(?:#.*)?$/);
  if (quoted) {
    return quoted[1] !== undefined ? quoted[1].replaceAll("''", "'") : JSON.parse(`"${quoted[2]}"`);
  }
  return raw.replace(/\s+#.*$/, '').trim();
}

/** Parses a list field into its slugs; `itemPattern` matches one block item. */
function slugList(lines, field, itemPattern, file) {
  const start = lines.findIndex((line) => line.startsWith(`${field}:`));
  if (start === -1) return [];
  const inline = lines[start].slice(field.length + 1).replace(/\s+#.*$/, '').trim();

  if (inline) {
    const item = `(?:'[^']*'|"[^"]*"|[a-z0-9-]+)`;
    if (/^\[\s*\]$/.test(inline)) return [];
    if (field === 'seeds' && new RegExp(`^\\[\\s*${item}(?:\\s*,\\s*${item})*\\s*,?\\s*\\]$`).test(inline)) {
      return inline.match(new RegExp(item, 'g')).map(scalar);
    }
    error(file, `unsupported format for "${field}"`);
    return [];
  }

  const slugs = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\s*(?:#.*)?$/.test(line)) continue;
    if (/^[^\s-]/.test(line)) break; // next top-level field
    if (!/^\s*-(?:\s|$)/.test(line)) continue; // other keys of the same item
    const match = line.match(itemPattern);
    if (match) slugs.push(scalar(match[1]));
    else error(file, `unsupported "${field}" item: ${line.trim()}`);
  }
  if (slugs.length === 0) error(file, `unsupported format for "${field}"`);
  return slugs;
}

/** Parses `tags`: a flow array, on one or several lines, or a block list. */
function tagList(lines, file) {
  const start = lines.findIndex((line) => line.startsWith('tags:'));
  if (start === -1) return [];
  const length = lines.slice(start + 1).findIndex((line) => /^[^\s\-\]#]/.test(line));
  const end = length === -1 ? lines.length : start + 1 + length;
  const value = [lines[start].slice('tags:'.length), ...lines.slice(start + 1, end)]
    .filter((line) => !/^\s*#/.test(line))
    .join('\n')
    .trim();

  const item = `(?:'(?:[^']|'')*'|"(?:[^"\\\\]|\\\\.)*"|[^\\s'"\\[\\]{},#:-][^'"\\[\\]{},#:\\n]*)`;
  if (/^\[\s*\]$/.test(value)) return [];
  if (new RegExp(`^\\[\\s*${item}(?:\\s*,\\s*${item})*\\s*,?\\s*\\](?:\\s+#.*)?$`).test(value)) {
    return value.slice(1, value.lastIndexOf(']')).match(new RegExp(item, 'g')).map(scalar);
  }
  if (new RegExp(`^-\\s+${item}(?:\\s*\\n\\s*-\\s+${item})*$`).test(value)) {
    return value.split('\n').map((line) => scalar(line.replace(/^\s*-\s+/, '')));
  }
  error(file, 'unsupported format for "tags"');
  return [];
}

function parseFrontmatter(raw, file) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) {
    error(file, 'missing frontmatter');
    return { fields: {}, tags: [], connections: [], seeds: [] };
  }
  const lines = match[1].split(/\r?\n/);
  const fields = {};
  for (const line of lines) {
    const kv = line.match(/^(\w+):\s*(.+?)\s*$/);
    if (kv && SCALARS.includes(kv[1])) fields[kv[1]] = scalar(kv[2]);
  }
  return {
    fields,
    tags: tagList(lines, file),
    connections: slugList(lines, 'connections', /^\s*-\s+slug:\s*(.+?)\s*$/, file),
    seeds: slugList(lines, 'seeds', /^\s*-\s+([^:]+?)\s*$/, file),
  };
}

/** Loads a collection as { en: Map(slug -> entry), es: Map(...) }. */
async function load(collection) {
  const byLang = {};
  for (const lang of LANGS) {
    const dir = path.join(ROOT, 'src/content', collection, lang);
    const names = (await readdir(dir)).filter((n) => n.endsWith('.md') && !n.startsWith('_')).sort();
    byLang[lang] = new Map();
    for (const name of names) {
      const file = `src/content/${collection}/${lang}/${name}`;
      const raw = await readFile(path.join(ROOT, file), 'utf8');
      byLang[lang].set(name.slice(0, -'.md'.length), { file, ...parseFrontmatter(raw, file) });
    }
  }
  return byLang;
}

/** Every slug exists in both languages and the mirrored fields match. */
function checkPairs({ en, es }, mirrored) {
  for (const slug of new Set([...en.keys(), ...es.keys()])) {
    const a = en.get(slug);
    const b = es.get(slug);
    if (!a || !b) {
      error((a ?? b).file, `missing its ${a ? 'es' : 'en'} counterpart`);
      continue;
    }
    for (const field of mirrored) {
      if (a.fields[field] !== b.fields[field]) {
        error(b.file, `"${field}" is ${b.fields[field]} but en has ${a.fields[field]}`);
      }
    }
  }
}

/**
 * Movies and watchlist share one theme vocabulary: each English tag has exactly
 * one Spanish translation and vice versa. Tags are paired by position, so both
 * files of a pair must list the same themes in the same order.
 */
function checkTags(collections) {
  const names = { en: 'English', es: 'Spanish' };
  const translations = { en: new Map(), es: new Map() }; // tag -> Map(translation -> files)
  const spellings = { en: new Map(), es: new Map() }; // lowercased tag -> Map(tag -> file)

  const pair = (lang, tag, translation, file) => {
    const found = translations[lang].get(tag) ?? new Map();
    translations[lang].set(tag, found.set(translation, [...(found.get(translation) ?? []), file]));
  };

  for (const { en, es } of collections) {
    for (const entries of [en, es]) {
      const lang = entries === en ? 'en' : 'es';
      for (const { file, tags } of entries.values()) {
        for (const [i, tag] of tags.entries()) {
          if (tags.indexOf(tag) !== i) error(file, `tag "${tag}" is repeated`);
          const key = tag.toLowerCase();
          const found = spellings[lang].get(key) ?? new Map();
          if (!found.has(tag)) spellings[lang].set(key, found.set(tag, file));
        }
      }
    }
    for (const [slug, a] of en) {
      const b = es.get(slug);
      if (!b) continue; // already reported by checkPairs
      if (a.tags.length !== b.tags.length) {
        error(b.file, `has ${b.tags.length} tags but en has ${a.tags.length}`);
        continue;
      }
      a.tags.forEach((tag, i) => {
        pair('en', tag, b.tags[i], b.file);
        pair('es', b.tags[i], tag, a.file);
      });
    }
  }

  for (const lang of LANGS) {
    const other = lang === 'en' ? 'es' : 'en';
    for (const [tag, found] of translations[lang]) {
      if (found.size < 2) continue;
      const list = [...found].map(([translation, files]) => `\n    "${translation}" in ${files.join(', ')}`);
      errors.push(
        `${names[lang]} tag "${tag}" has ${found.size} ${names[other]} translations; ` +
          `keep one, and list tags in the same order in both languages:${list.join('')}`
      );
    }
    for (const found of spellings[lang].values()) {
      if (found.size < 2) continue;
      const list = [...found].map(([tag, file]) => `"${tag}" (${file})`);
      errors.push(`${names[lang]} tag is capitalized in ${found.size} ways: ${list.join(', ')}`);
    }
  }
}

// Copied from directorSlug() in src/lib/directors.ts, which imports
// astro:content and cannot run in plain Node. Keep both in sync.
function directorSlug(name) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function readJson(relative) {
  const file = path.join(ROOT, relative);
  return existsSync(file) ? JSON.parse(await readFile(file, 'utf8')) : {};
}

const movies = await load('movies');
const watchlist = await load('watchlist');
const directors = await load('directors');

checkPairs(movies, ['director', 'year', 'watchedOn', 'rating']);
checkPairs(watchlist, ['director', 'year', 'order']);
checkPairs(directors, []);
checkTags([movies, watchlist]);

for (const lang of LANGS) {
  const studied = movies[lang];

  for (const [slug, entry] of studied) {
    for (const target of entry.connections) {
      if (target === slug) error(entry.file, 'connects to itself');
      else if (!studied.has(target)) error(entry.file, `connection to unknown film "${target}"`);
    }
  }

  for (const [slug, entry] of watchlist[lang]) {
    for (const seed of entry.seeds) {
      if (!studied.has(seed)) error(entry.file, `seed is an unknown film "${seed}"`);
    }
    if (LANGS.some((l) => movies[l].has(slug))) {
      error(entry.file, 'is already studied in movies; remove it from the watchlist');
    }
  }

  const credited = new Set([...studied.values()].map((m) => m.fields.director));
  for (const [slug, entry] of directors[lang]) {
    const { name } = entry.fields;
    if (!name) {
      error(entry.file, 'missing "name"');
      continue;
    }
    if (directorSlug(name) !== slug) error(entry.file, `should be named ${directorSlug(name)}.md`);
    if (!credited.has(name)) error(entry.file, `"${name}" matches no film's director`);
  }
}

const { films = {} } = await readJson('src/data/streaming.json');
const overrides = await readJson('src/data/streaming.overrides.json');
const queued = new Set(LANGS.flatMap((lang) => [...watchlist[lang].keys()]));
for (const slug of Object.keys(films)) {
  if (!queued.has(slug)) warnings.push(`src/data/streaming.json: "${slug}" is not in the watchlist`);
}
for (const slug of queued) {
  if (!films[slug] && !overrides[slug]?.skip) {
    warnings.push(`src/data/streaming.json: no entry for "${slug}"`);
  }
}

for (const message of warnings) console.warn(`WARN: ${message}`);
for (const message of errors) console.error(`ERROR: ${message}`);
if (errors.length > 0) process.exit(1);

console.log(
  `OK — ${movies.en.size} movies, ${watchlist.en.size} watchlist, ${directors.en.size} directors checked`
);
