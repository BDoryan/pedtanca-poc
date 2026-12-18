import { getCollection } from 'astro:content'

export async function articles() {
  const posts = await getCollection('blog', ({ data }) => !data.brouillon)
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || a.id.localeCompare(b.id))
}

export const dateFr = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' })
