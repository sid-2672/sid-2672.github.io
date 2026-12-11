import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Single source of truth: these files render the page AND feed the
 * assistant's knowledge base (see src/lib/kb.ts → /kb.json).
 * Every claim here must trace back to the résumé or academic CV.
 */

const depthItem = z.object({ label: z.string(), text: z.string() });

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    num: z.string(),
    chapter: z.enum(['retrieve', 'perceive', 'reason', 'speak']),
    repo: z.url(),
    summary: z.string(),
    tags: z.array(z.string()),
    order: z.object({ recruiter: z.number(), professor: z.number() }),
    depth: z.array(depthItem),
  }),
});

const experience = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/experience' }),
  schema: z.object({
    company: z.string(),
    role: z.string(),
    dates: z.string(),
    location: z.string(),
    sort: z.number(),
    bullets: z.array(z.string()),
    tags: z.array(z.string()),
  }),
});

export const collections = { projects, experience };
