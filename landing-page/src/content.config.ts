import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '*.md' }),
  schema: ({ image }) => z.object({
    titre: z.string().trim().min(1),
    description: z.string().trim().min(1),
    date: z.coerce.date(),
    rubrique: z.string().trim().min(1).default('Conseils'),
    couverture: image().optional(),
    brouillon: z.boolean().default(false)
  })
})

export const collections = { blog }
