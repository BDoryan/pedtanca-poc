import { defineCollection, type SchemaContext } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const text = z.string().trim().min(1)
const fields = ({ image }: SchemaContext) => z.object({
  titre: text,
  description: text,
  rubrique: text.default('Conseils'),
  couverture: image().optional(),
  brouillon: z.boolean().default(false)
})

function library(folder: string) {
  return defineCollection({
    loader: glob({ base: './src/content/' + folder, pattern: '*.md' }),
    schema: ctx => fields(ctx).extend({
      ordre: z.number().int().default(100),
      capture: z.object({ image: ctx.image(), legende: text }).optional()
    })
  })
}

export const collections = {
  blog: defineCollection({
    loader: glob({ base: './src/content/blog', pattern: '*.md' }),
    schema: ctx => fields(ctx).extend({ date: z.coerce.date() })
  }),
  guides: library('guides'),
  fonctionnalites: library('fonctionnalites')
}
