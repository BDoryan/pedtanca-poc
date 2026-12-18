/** Liens fixes du pied de la barre latérale : seules ces adresses peuvent être ouvertes depuis l'interface. */
export const LINKS = {
  author: 'https://www.doryanbessiere.fr',
  repository: 'https://github.com/BDoryan/pedtanca-poc'
} as const

export type LinkTarget = keyof typeof LINKS
