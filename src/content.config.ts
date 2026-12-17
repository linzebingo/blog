import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

export const collections = {
  posts: defineCollection({
    loader: glob({
      base: './src/content/posts',
      pattern: '**/*.md',
      generateId: ({ entry }) => entry.replace(/(?:\/index)?\.md$/, ''),
    }),
    schema: z.object({
      title: z.string().min(1),
      date: z.coerce.date(),
      description: z.string().optional(),
      author: z.string().min(1).optional(),
      tags: z.array(z.string()).default(['工程']),
      sources: z.array(z.object({
        name: z.enum(['小红书', '抖音']),
        url: z.string().url().startsWith('https://'),
      })).default([]),
    }),
  }),
};
