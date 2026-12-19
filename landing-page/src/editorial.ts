import { url } from './links'
import { getCollection, type CollectionEntry } from 'astro:content'

export const sections = {
  fonctionnalites: {
    label: 'Fonctionnalités',
    title: 'Les fonctionnalités de PedTanca',
    description: 'Découvrez comment inscrire les équipes, tirer les parties et afficher les résultats de votre concours de pétanque.'
  },
  guides: {
    label: 'Guides',
    title: 'Organiser un concours de pétanque',
    description: 'Des guides pas à pas pour préparer votre concours, choisir la formation des équipes et utiliser PedTanca au bord des terrains.'
  },
  blog: {
    label: 'Blog',
    title: 'Le blog de PedTanca',
    description: 'Des conseils pour les bénévoles qui accueillent les joueurs, tiennent la table de marque et font vivre leur club de pétanque.'
  }
}

export type Section = keyof typeof sections
export type Entry = CollectionEntry<Section>
export const sectionNames = Object.keys(sections) as Section[]
export const dateFr = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' })

export async function entries(section: Section, { preview = false } = {}) {
  const posts = await getCollection(section, ({ data }) =>
    !data.brouillon || (preview && import.meta.env.DEV))
  const order = ({ data }: Entry) => 'date' in data ? -data.date.getTime() : data.ordre
  return posts.sort((a, b) => order(a) - order(b) || a.id.localeCompare(b.id))
}

export const hrefFor = (entry: Entry) => url(entry.collection + '/' + entry.id + '/')
