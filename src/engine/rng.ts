/**
 * Générateur pseudo-aléatoire à graine (mulberry32).
 * Chaque action qui tire au sort porte sa propre graine : rejouer l'historique
 * d'un concours redonne exactement les mêmes tirages.
 */
export type Rng = () => number

export function createRng(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Entier dans [0, max[. */
export function randomInt(rng: Rng, max: number): number {
  return Math.floor(rng() * max)
}

/**
 * Mélange de Fisher-Yates : chaque ordre a la même probabilité.
 * (L'ancienne version tirait avec `nextInt(taille - 1)` et ne choisissait jamais le dernier élément.)
 */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1)
    const tmp = result[i] as T
    result[i] = result[j] as T
    result[j] = tmp
  }
  return result
}

/** Nouvelle graine aléatoire, à stocker dans l'action qui en a besoin. */
export function newSeed(): number {
  const buffer = new Uint32Array(1)
  globalThis.crypto.getRandomValues(buffer)
  return buffer[0] ?? 0
}
