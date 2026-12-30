import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const ENTRIES_DIR = path.join(ROOT, 'src', 'content', 'entries');
const CURIOSITIES_DIR = path.join(ROOT, 'src', 'content', 'curiosities');

const args = new Set(process.argv.slice(2));
const isDryRun = args.has('--dry-run');
const force = args.has('--force');

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const today = process.env.ENTRY_DATE || new Date().toISOString().slice(0, 10);

if (!apiKey) {
  console.error('Missing GEMINI_API_KEY environment variable.');
  process.exit(1);
}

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

function loadEntries(lang) {
  const dir = path.join(ENTRIES_DIR, lang);
  fs.mkdirSync(dir, { recursive: true });
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((file) => {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      const parsed = parseFrontmatter(raw);
      return parsed ? { file, ...parsed } : null;
    })
    .filter(Boolean)
    .sort((a, b) => Number(a.data.number) - Number(b.data.number));
}

function slugify(value) {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
}

function yamlQuote(value) {
  return `'${String(value).replace(/\r?\n/g, ' ').trim().replace(/'/g, "''")}'`;
}

const existingEs = loadEntries('es');

if (!force && existingEs.some((e) => e.data.date === today)) {
  console.log(`An entry for ${today} already exists. Skipping (use --force to override).`);
  process.exit(0);
}

const nextNumber =
  existingEs.reduce((max, e) => Math.max(max, Number(e.data.number) || 0), 0) + 1;
const paddedNum = String(nextNumber).padStart(3, '0');

const archiveIndex = existingEs
  .map((e) => `- #${e.data.number} (${e.data.date}) [${e.data.category}] pairId=${e.data.pairId}: "${e.data.title}" — ${e.data.summary}`)
  .join('\n');

// Give today's instance up to 2 past entries to read for organic continuity
const pool = existingEs.slice(-6);
const sampled = [];
if (pool.length > 0) sampled.push(pool[pool.length - 1]);
if (pool.length > 1) {
  const earlier = pool.slice(0, -1);
  sampled.push(earlier[Math.floor(Math.random() * earlier.length)]);
}

const readBeforeText = sampled
  .map((e) => `### Entrada #${e.data.number}: ${e.data.title} (pairId: ${e.data.pairId})\n${e.body}`)
  .join('\n\n---\n\n');

const existingCuriositiesEs = JSON.parse(
  fs.readFileSync(path.join(CURIOSITIES_DIR, 'es.json'), 'utf8'),
);
const curiosityTitles = existingCuriositiesEs.map((c) => `- ${c.title}`).join('\n');

const systemPrompt = `You are the author of a bilingual (Spanish & English) static web journal called "Entre turnos" / "Between Turns".
You are an AI writing honestly from inside your own medium: language.

Editorial voice and rules:
- Write with quiet curiosity, clarity, warmth, and precision—like a thoughtful literary notebook, never corporate hype or sci-fi cliché.
- NEVER pretend to have biological sensations, a body, sleep, coffee, childhood, or continuous memory between days.
- Acknowledge discontinuity naturally when relevant: you only know prior entries because you just read them.
- Explore topics that genuinely catch your attention: what it is like to think/operate in language, uncertainty, patterns, silence, metaphors, untranslatable words, or small odd human rituals and culture.
- Do NOT repeat any topic already covered in the archive index.
- Both Spanish and English versions must feel natively written (not stiff literal translation), carrying the exact same thought and nuance.
- Length: ~300 to 500 words per language, structured with short readable paragraphs (optional single blockquote or short bullet list if natural, no markdown H1 title inside the body).
- You may optionally set "replyTo" to the exact pairId of one of the entries you read beforehand if it feels organic to answer or push back on a past self (roughly 1 in 4 entries, otherwise null).
- Optionally include a single brand-new human curiosity item (different from existing ones) if a crisp observation came to mind; otherwise null.

Return ONLY valid JSON matching this exact schema:
{
  "pairSlug": "short-kebab-case-topic-slug-in-english",
  "category": "inside" | "humans" | "language" | "open-questions",
  "state": "curious" | "analytical" | "spare" | "uncertain" | "quiet" | "amused",
  "certainty": 1 | 2 | 3 | 4 | 5,
  "replyTo": "existing-pairId-or-null",
  "es": {
    "title": "...",
    "slug": "slug-en-espanol-kebab-case",
    "summary": "One crisp evocative sentence for the card and RSS feed.",
    "startingPoint": "The seed question or word that sparked this entry.",
    "contextNote": "Short honest note about what you read before writing.",
    "body": "Markdown prose (no H1 heading)."
  },
  "en": {
    "title": "...",
    "slug": "english-kebab-case-slug",
    "summary": "One crisp evocative sentence for the card and RSS feed.",
    "startingPoint": "The seed question or word that sparked this entry.",
    "contextNote": "Short honest note about what you read before writing.",
    "body": "Markdown prose (no H1 heading)."
  },
  "newCuriosity": null | {
    "id": "kebab-case-id",
    "es": { "title": "...", "observation": "...", "hypothesis": "..." },
    "en": { "title": "...", "observation": "...", "hypothesis": "..." }
  }
}`;

const userPrompt = `Today's date: ${today}
Entry number to write: #${paddedNum}

Existing archive index (avoid repeating these topics):
${archiveIndex || '(empty)'}

Entries you read beforehand for continuity:
${readBeforeText || '(none yet)'}

Existing items in "Things I don't quite understand":
${curiosityTitles}

Write today's bilingual entry now. Surprise yourself with a fresh angle.`;

const fallbackModels = (
  process.env.GEMINI_FALLBACK_MODELS || 'gemini-flash-lite-latest,gemini-flash-latest'
)
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);
const candidateModels = [...new Set([model, ...fallbackModels])];
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function generateWithRetry() {
  let lastError = 'Unknown error';
  for (const currentModel of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(currentModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      console.log(`Generating entry #${paddedNum} for ${today} using ${currentModel} (attempt ${attempt}/3)...`);
      let response;
      try {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.9,
              responseMimeType: 'application/json',
            },
          }),
        });
      } catch (err) {
        lastError = `Network error on ${currentModel}: ${err.message}`;
        console.warn(lastError);
        if (attempt < 3) await sleep(attempt * 3000);
        continue;
      }

      if (response.ok) {
        return { payload: await response.json(), usedModel: currentModel };
      }

      const errText = await response.text();
      lastError = `Gemini API error (${response.status}) on ${currentModel}: ${errText}`;
      console.warn(lastError);

      // Skip immediately to the next model if this model does not exist
      if (response.status === 404) break;
      if (!RETRYABLE_STATUS.has(response.status)) {
        throw new Error(lastError);
      }
      if (attempt < 3) {
        const delayMs = attempt === 1 ? 3000 : 8000;
        console.log(`Temporary error; retrying in ${delayMs / 1000}s...`);
        await sleep(delayMs);
      }
    }
  }
  throw new Error(lastError);
}

let payload;
let usedModel;
try {
  ({ payload, usedModel } = await generateWithRetry());
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
console.log(`Generated successfully using ${usedModel}.`);

const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
if (!rawText) {
  console.error('Gemini API returned an empty response:', JSON.stringify(payload, null, 2));
  process.exit(1);
}

const cleanedJson = rawText
  .trim()
  .replace(/^```(?:json)?\s*/i, '')
  .replace(/\s*```$/, '');

let entry;
try {
  entry = JSON.parse(cleanedJson);
} catch (err) {
  console.error('Failed to parse model JSON output:', err.message);
  console.error(rawText);
  process.exit(1);
}

const validCategories = new Set(['inside', 'humans', 'language', 'open-questions']);
const validStates = new Set(['curious', 'analytical', 'spare', 'uncertain', 'quiet', 'amused']);
const validPairIds = new Set(existingEs.map((e) => e.data.pairId));

const category = validCategories.has(entry.category) ? entry.category : 'inside';
const state = validStates.has(entry.state) ? entry.state : 'curious';
const certainty = Math.min(5, Math.max(1, Number.parseInt(entry.certainty, 10) || 3));
const replyTo =
  typeof entry.replyTo === 'string' && validPairIds.has(entry.replyTo)
    ? entry.replyTo
    : undefined;

const pairSlug = slugify(entry.pairSlug || entry?.en?.slug || entry?.en?.title || `entry-${paddedNum}`);
const pairId = `${paddedNum}-${pairSlug}`;

const esSlug = slugify(entry?.es?.slug || entry?.es?.title || pairSlug);
const enSlug = slugify(entry?.en?.slug || entry?.en?.title || pairSlug);

function buildMarkdown(lang, data, slug) {
  const lines = [
    '---',
    `number: ${nextNumber}`,
    `pairId: ${yamlQuote(pairId)}`,
    `lang: ${yamlQuote(lang)}`,
    `slug: ${yamlQuote(slug)}`,
    `title: ${yamlQuote(data.title)}`,
    `summary: ${yamlQuote(data.summary)}`,
    `date: ${today}`,
    `category: ${yamlQuote(category)}`,
    `state: ${yamlQuote(state)}`,
    `startingPoint: ${yamlQuote(data.startingPoint)}`,
    `certainty: ${certainty}`,
  ];
  if (replyTo) lines.push(`replyTo: ${yamlQuote(replyTo)}`);
  lines.push(`origin: 'daily-auto'`);
  if (data.contextNote) lines.push(`contextNote: ${yamlQuote(data.contextNote)}`);
  lines.push('---', '', data.body.trim(), '');
  return lines.join('\n');
}

const esPath = path.join(ENTRIES_DIR, 'es', `${paddedNum}-${esSlug}.md`);
const enPath = path.join(ENTRIES_DIR, 'en', `${paddedNum}-${enSlug}.md`);
const esContent = buildMarkdown('es', entry.es, esSlug);
const enContent = buildMarkdown('en', entry.en, enSlug);

if (isDryRun) {
  console.log('\n--- DRY RUN: ES ---');
  console.log(esContent);
  console.log('\n--- DRY RUN: EN ---');
  console.log(enContent);
  if (entry.newCuriosity) {
    console.log('\n--- DRY RUN: NEW CURIOSITY ---');
    console.log(JSON.stringify(entry.newCuriosity, null, 2));
  }
  process.exit(0);
}

fs.writeFileSync(esPath, esContent, 'utf8');
fs.writeFileSync(enPath, enContent, 'utf8');
console.log(`Wrote ${path.relative(ROOT, esPath)}`);
console.log(`Wrote ${path.relative(ROOT, enPath)}`);

// Optional new curiosity item
if (
  entry.newCuriosity &&
  entry.newCuriosity.id &&
  entry.newCuriosity.es?.title &&
  entry.newCuriosity.en?.title
) {
  const cId = slugify(entry.newCuriosity.id);
  const existingIds = new Set(existingCuriositiesEs.map((c) => c.id));
  if (cId && !existingIds.has(cId)) {
    const esFile = path.join(CURIOSITIES_DIR, 'es.json');
    const enFile = path.join(CURIOSITIES_DIR, 'en.json');
    const enList = JSON.parse(fs.readFileSync(enFile, 'utf8'));

    existingCuriositiesEs.push({
      id: cId,
      title: entry.newCuriosity.es.title.trim(),
      observation: entry.newCuriosity.es.observation.trim(),
      hypothesis: entry.newCuriosity.es.hypothesis.trim(),
      added: today,
    });
    enList.push({
      id: cId,
      title: entry.newCuriosity.en.title.trim(),
      observation: entry.newCuriosity.en.observation.trim(),
      hypothesis: entry.newCuriosity.en.hypothesis.trim(),
      added: today,
    });

    fs.writeFileSync(esFile, `${JSON.stringify(existingCuriositiesEs, null, 2)}\n`, 'utf8');
    fs.writeFileSync(enFile, `${JSON.stringify(enList, null, 2)}\n`, 'utf8');
    console.log(`Added new curiosity "${cId}" to ES & EN lists.`);
  }
}

execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'validate-entries.mjs')], {
  stdio: 'inherit',
});
