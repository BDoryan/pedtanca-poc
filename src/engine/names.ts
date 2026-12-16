import { randomInt, type Rng } from './rng'

const FIRST_NAMES = [
  'Alice', 'Bruno', 'Chloé', 'Damien', 'Emma', 'Farid', 'Gaëlle', 'Hugo', 'Inès', 'Julien',
  'Karima', 'Louis', 'Manon', 'Nicolas', 'Océane', 'Pierre', 'Quentin', 'Rose', 'Samuel', 'Théo',
  'Ursule', 'Valentin', 'William', 'Yasmine', 'Zoé', 'Antoine', 'Bernard', 'Camille', 'Denis', 'Élise',
  'Fabien', 'Gérard', 'Hélène', 'Isabelle', 'Jacques', 'Laurent', 'Martine', 'Noël', 'Odile', 'Pascal',
  'Raymond', 'Sylvie', 'Thierry', 'Véronique', 'Yannick', 'Georges', 'Marcel', 'Josette', 'René', 'Simone'
]

const LAST_NAMES = [
  'Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand', 'Leroy', 'Moreau',
  'Simon', 'Laurent', 'Lefebvre', 'Michel', 'Garcia', 'David', 'Bertrand', 'Roux', 'Vincent', 'Fournier',
  'Morel', 'Girard', 'André', 'Lefèvre', 'Mercier', 'Dupont', 'Lambert', 'Bonnet', 'François', 'Martinez',
  'Legrand', 'Garnier', 'Faure', 'Rousseau', 'Blanc', 'Guerin', 'Muller', 'Henry', 'Roussel', 'Nicolas',
  'Perrin', 'Morin', 'Mathieu', 'Clement', 'Gauthier', 'Dumont', 'Lopez', 'Fontaine', 'Chevalier', 'Robin'
]

/**
 * Nom de joueur fictif pour la simulation, différent de tous les noms déjà pris
 * (comparaison sans tenir compte de la casse).
 */
export function generatePlayerName(rng: Rng, taken: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    const first = FIRST_NAMES[randomInt(rng, FIRST_NAMES.length)] ?? 'Joueur'
    const last = LAST_NAMES[randomInt(rng, LAST_NAMES.length)] ?? 'Simulé'
    const name = `${first} ${last.toUpperCase()}`
    if (!taken.has(name.toLowerCase())) return name
  }
  let n = taken.size + 1
  while (taken.has(`joueur ${n}`)) n++
  return `Joueur ${n}`
}
