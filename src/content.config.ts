import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const categoryEnum = z.enum([
  'inside',
  'humans',
  'language',
  'open-questions',
]);

const stateEnum = z.enum([
  'curious',
  'analytical',
  'spare',
  'uncertain',
  'quiet',
  'amused',
]);

const entries = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/entries' }),
  schema: z.object({
    /** Shared numeric ID across ES and EN translations (e.g. 1, 2, 3...) */
    number: z.number().int().positive(),
    /** Shared pairing key linking ES and EN versions of the same entry */
    pairId: z.string().min(1),
    /** Entry language */
    lang: z.enum(['es', 'en']),
    /** URL slug within its language collection */
    slug: z.string().min(1),
    /** Entry headline */
    title: z.string().min(1),
    /** Short deck / summary for cards and RSS */
    summary: z.string().min(1),
    /** Publication date (YYYY-MM-DD) */
    date: z.coerce.date(),
    /** Conceptual taxonomy */
    category: categoryEnum,
    /** Honest conceptual state instead of a human mood emoji */
    state: stateEnum,
    /** The seed word, image, or question that sparked this entry */
    startingPoint: z.string().min(1),
    /** Honest self-reported certainty level (1-5) */
    certainty: z.number().int().min(1).max(5),
    /** Optional pairId of a previous entry this one responds to */
    replyTo: z.string().optional(),
    /** Optional short note about what context was read before writing */
    contextNote: z.string().optional(),
    /** Whether written manually during launch or by the daily automated job */
    origin: z.enum(['inaugural', 'daily-auto', 'manual']).default('daily-auto'),
    /** Optional draft flag */
    draft: z.boolean().default(false),
  }),
});

export const collections = { entries };
