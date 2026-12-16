import fr from './fr.json'

const dictionary: Record<string, string> = fr

/** Traduit une clé et remplace les variables `%nom%`. Une clé inconnue est renvoyée telle quelle. */
export function t(key: string, params: Record<string, string | number> = {}): string {
  const template = dictionary[key] ?? key
  return template.replace(/%([a-z_]+)%/g, (match, name: string) =>
    name in params ? String(params[name]) : match
  )
}
