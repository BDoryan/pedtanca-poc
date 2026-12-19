import fr from './i18n/fr.json'

/**
 * Reconnaît les textes de l'interface, les seuls laissés lisibles dans l'enregistrement de l'écran.
 *
 * Règle sûre par défaut : un texte n'est visible que s'il vient de fr.json (avec ses variables) ou s'il
 * n'est fait que de nombres et de mots de date. Tout le reste (noms des joueurs, des équipes, des clubs,
 * des concours, fichiers…) est masqué, y compris dans un écran ajouté plus tard.
 */

/** Mots d'une date ou d'une durée (« Samedi 19 décembre », « 1 h 05 min ») et de numérotation. */
const DATE_WORDS = new Set([
  'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche',
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
  'h', 'min', 'n°'
])

/** Ponctuation et signes qui peuvent entourer un texte sans rien dire de personne. */
const EDGES = /^[\s:;,.·•–—\-!?()«»"'’…*#+/|]+|[\s:;,.·•–—\-!?()«»"'’…*#+/|]+$/g

function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Textes lisibles tels quels : noms de logiciels affichés sans passer par fr.json, puis ceux de fr.json. */
const exact = new Set<string>(['PedTanca', 'GitHub'])
const templates: RegExp[] = []
for (const value of Object.values(fr as Record<string, string>)) {
  // Un texte sur plusieurs lignes peut être affiché ligne par ligne.
  for (const line of [value, ...value.split('\n')]) {
    const text = normalize(line)
    if (!text) continue
    if (/%[a-z_]+%/.test(text)) {
      const parts = text.split(/%[a-z_]+%/).map(escape)
      templates.push(new RegExp(`^${parts.join('(.+?)')}$`))
    } else {
      exact.add(text)
      exact.add(text.replace(EDGES, ''))
    }
  }
}

/** Nombres, dates, durées : rien de personnel. */
function isNumeric(text: string): boolean {
  return text
    .toLowerCase()
    .split(/[\s.,:;/\-–—+×%#()«»!?'’"…]+/)
    .every((word) => word === '' || /^\d+(e|er|ème)?$/.test(word) || DATE_WORDS.has(word))
}

/** Vrai si le texte peut rester lisible dans l'enregistrement de l'écran. */
export function isInterfaceText(text: string, depth = 0): boolean {
  const value = normalize(text)
  if (value === '' || isNumeric(value)) return true
  if (exact.has(value) || exact.has(value.replace(EDGES, ''))) return true
  // Texte avec variables (« Tour numéro %turn% ») : chaque valeur doit elle-même être sans risque.
  if (depth > 1) return false
  for (const template of templates) {
    const match = template.exec(value) ?? template.exec(value.replace(EDGES, ''))
    if (match && match.slice(1).every((part) => isInterfaceText(part, depth + 1))) return true
  }
  return false
}
