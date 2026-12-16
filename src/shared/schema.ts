import { z } from 'zod'
import { COMPOSITIONS, COURSES, DISCIPLINES, FORMATIONS } from '../engine/configuration'
import { CONTEST_FILE_FORMAT, CONTEST_FILE_VERSION, type ContestAction, type ContestFile } from '../engine/types'

const seed = z.number().int().min(0).max(0xffffffff)

export const contestActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('addTeam'), players: z.array(z.string().max(200)).min(1).max(3) }),
  z.object({ type: z.literal('removeTeam'), teamId: z.number().int().positive() }),
  z.object({ type: z.literal('simulate'), count: z.number().int().positive(), seed }),
  z.object({ type: z.literal('start'), seed }),
  z.object({
    type: z.literal('setResult'),
    partyId: z.string().max(64),
    winner: z.number().int().positive(),
    loserScore: z.number().int().min(0).max(12),
    seed
  }),
  z.object({ type: z.literal('finish') })
]) satisfies z.ZodType<ContestAction>

export const contestFileSchema = z.object({
  format: z.literal(CONTEST_FILE_FORMAT),
  version: z.literal(CONTEST_FILE_VERSION),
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

export const settingsSchema = z.object({
  language: z.literal('fr'),
  lastSeenVersion: z.string().nullable()
})
export type Settings = z.infer<typeof settingsSchema>
export const DEFAULT_SETTINGS: Settings = { language: 'fr', lastSeenVersion: null }
