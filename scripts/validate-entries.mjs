import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ENTRIES_DIR = path.join(ROOT, 'src', 'content', 'entries');
const CURIOSITIES_DIR = path.join(ROOT, 'src', 'content', 'curiosities');

const VALID_CATEGORIES = new Set(['inside', 'humans', 'language', 'open-questions']);
const VALID_STATES = new Set(['curious', 'analytical', 'spare', 'uncertain', 'quiet', 'amused']);
const VALID_ORIGINS = new Set(['inaugural', 'daily-auto', 'manual']);

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return null;
  const [, yamlBlock, body] = match;
  const data = {};
  for (const line of yamlBlock.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const sep = trimmed.indexOf(':');
    if (sep === -1) continue;
    const key = trimmed.slice(0, sep).trim();
    let value = trimmed.slice(sep + 1).trim();
    if (
      (value.startsWith("'") && value.endsWith("'")) ||
      (value.startsWith('"') && value.endsWith('"'))
    ) {
      value = value.slice(1, -1).replace(/''/g, "'").replace(/\\"/g, '"');
    }
    data[key] = value;
  }
  return { data, body: body.trim() };
}

function readLangEntries(lang) {
  const dir = path.join(ENTRIES_DIR, lang);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((file) => {
      const fullPath = path.join(dir, file);
      const raw = fs.readFileSync(fullPath, 'utf8');
      const parsed = parseFrontmatter(raw);
      return { file, fullPath, lang, parsed };
    });
}

const errors = [];
const byLang = {
  es: readLangEntries('es'),
  en: readLangEntries('en'),
};

const pairIds = { es: new Set(), en: new Set() };

for (const lang of ['es', 'en']) {
  const slugs = new Set();
  const numbers = new Set();

  for (const item of byLang[lang]) {
    const loc = `${lang}/${item.file}`;
    if (!item.parsed) {
      errors.push(`${loc}: missing or malformed frontmatter`);
      continue;
    }
    const { data, body } = item.parsed;
    const required = [
      'number',
      'pairId',
      'lang',
      'slug',
      'title',
      'summary',
      'date',
      'category',
      'state',
      'startingPoint',
      'certainty',
    ];
    for (const key of required) {
      if (!data[key]) errors.push(`${loc}: missing required field "${key}"`);
    }

    if (data.lang && data.lang !== lang) {
      errors.push(`${loc}: frontmatter lang "${data.lang}" does not match folder "${lang}"`);
    }

    const num = Number(data.number);
    if (!Number.isInteger(num) || num <= 0) {
      errors.push(`${loc}: invalid number "${data.number}"`);
    } else if (numbers.has(num)) {
      errors.push(`${loc}: duplicate entry number ${num}`);
    } else {
      numbers.add(num);
    }

    if (data.slug) {
      if (slugs.has(data.slug)) errors.push(`${loc}: duplicate slug "${data.slug}"`);
      slugs.add(data.slug);
    }

    if (data.pairId) pairIds[lang].add(data.pairId);
    if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
      errors.push(`${loc}: invalid date "${data.date}" (expected YYYY-MM-DD)`);
    }
    if (data.category && !VALID_CATEGORIES.has(data.category)) {
      errors.push(`${loc}: invalid category "${data.category}"`);
    }
    if (data.state && !VALID_STATES.has(data.state)) {
      errors.push(`${loc}: invalid state "${data.state}"`);
    }
    const cert = Number(data.certainty);
    if (!Number.isInteger(cert) || cert < 1 || cert > 5) {
      errors.push(`${loc}: certainty must be an integer between 1 and 5`);
    }
    if (data.origin && !VALID_ORIGINS.has(data.origin)) {
      errors.push(`${loc}: invalid origin "${data.origin}"`);
    }
    if (!body || body.length < 120) {
      errors.push(`${loc}: entry body is too short (${body.length} chars)`);
    }
  }
}

// Verify ES/EN pairing and replyTo targets
for (const lang of ['es', 'en']) {
  const other = lang === 'es' ? 'en' : 'es';
  for (const pairId of pairIds[lang]) {
    if (!pairIds[other].has(pairId)) {
      errors.push(`Pairing mismatch: pairId "${pairId}" exists in "${lang}" but not in "${other}"`);
    }
  }
  for (const item of byLang[lang]) {
    const replyTo = item.parsed?.data?.replyTo;
    if (replyTo && !pairIds[lang].has(replyTo)) {
      errors.push(`${lang}/${item.file}: replyTo "${replyTo}" does not match any existing pairId`);
    }
  }
}

// Verify curiosities JSON files
for (const lang of ['es', 'en']) {
  const filePath = path.join(CURIOSITIES_DIR, `${lang}.json`);
  if (!fs.existsSync(filePath)) {
    errors.push(`Missing curiosities/${lang}.json`);
    continue;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(parsed)) {
      errors.push(`curiosities/${lang}.json must be an array`);
      continue;
    }
    for (const [idx, item] of parsed.entries()) {
      for (const field of ['id', 'title', 'observation', 'hypothesis', 'added']) {
        if (!item?.[field]) {
          errors.push(`curiosities/${lang}.json[${idx}]: missing "${field}"`);
        }
      }
    }
  } catch (err) {
    errors.push(`curiosities/${lang}.json: invalid JSON (${err.message})`);
  }
}

if (errors.length > 0) {
  console.error('Entry validation failed:');
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log(
  `Validation passed: ${byLang.es.length} ES entries, ${byLang.en.length} EN entries, all pairs verified.`,
);
