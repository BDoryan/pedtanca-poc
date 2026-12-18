import { replay, type ContestFile } from '../engine'
import { contestFileSchema } from './schema'

/** Vérifie qu'un contenu JSON est un concours valide et cohérent (son historique se rejoue). */
export function parseContestFile(raw: string): ContestFile {
  const file = contestFileSchema.parse(JSON.parse(raw)) as ContestFile
  replay(file)
  return file
}
