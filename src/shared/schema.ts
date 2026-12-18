import { z } from 'zod'
import { COMPOSITIONS, COURSES, DISCIPLINES, FORMATIONS } from '../engine/configuration'
import { MAX_TERRAINS } from '../engine/contest'
import { CONTEST_FILE_FORMAT, type ContestAction, type ContestFile } from '../engine/types'

const seed = z.number().int().min(0).max(0xffffffff)
/** Heure d'une action (tirage, résultat), facultative : absente des anciens fichiers. */
const at = z.string().max(40).optional()

export const contestActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('addTeam'), players: z.array(z.string().max(200)).min(1).max(3) }),
  z.object({ type: z.literal('removeTeam'), teamId: z.number().int().positive() }),
  z.object({ type: z.literal('simulate'), count: z.number().int().positive(), seed }),
  z.object({ type: z.literal('start'), seed, at }),
  z.object({
    type: z.literal('setResult'),
    partyId: z.string().max(64),
    winner: z.number().int().positive(),
    loserScore: z.number().int().min(0).max(12),
    seed,
    at
  }),
  z.object({ type: z.literal('nextRound'), seed, at }),
  z.object({ type: z.literal('setTerrains'), count: z.number().int().min(0).max(MAX_TERRAINS), at }),
  z.object({ type: z.literal('finish') })
]) satisfies z.ZodType<ContestAction>

export const contestFileSchema = z.object({
  format: z.literal(CONTEST_FILE_FORMAT),
  version: z.union([z.literal(1), z.literal(2)]),
  id: z.string().regex(/^[a-zA-Z0-9-]{1,64}$/),
  name: z.string().min(1).max(200),
  createdAt: z.string(),
  updatedAt: z.string(),
  configuration: z.object({
    discipline: z.enum(DISCIPLINES),
    course: z.enum(COURSES),
    composition: z.enum(COMPOSITIONS),
    formation: z.enum(FORMATIONS)
  }),
  actions: z.array(contestActionSchema),
  redo: z.array(contestActionSchema)
}) satisfies z.ZodType<ContestFile>
