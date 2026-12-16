import fr from './fr.json'

export type Language = 'fr'
export const LANGUAGES: Record<Language, string> = { fr: 'Français' }

const dictionaries: Record<Language, Record<string, string>> = { fr }

let current: Language = 'fr'

export function setLanguage(language: Language): void {
  current = language
}

/** Traduit une clé et remplace les variables `%nom%`. Une clé inconnue est renvoyée telle quelle. */
export function t(key: string, params: Record<string, string | number> = {}): string {
  const template = dictionaries[current][key] ?? key
  return template.replace(/%([a-z_]+)%/g, (match, name: string) =>
    name in params ? String(params[name]) : match
  )
}

/** Variante qui découpe le texte sur `<br>`, comme les dialogues de l'ancienne version. */
export function tLines(key: string, params: Record<string, string | number> = {}): string[] {
  return t(key, params).split('<br>')
}
