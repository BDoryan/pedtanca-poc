import type { ContestState } from './types'

/**
 * Un « règlement » bloque le démarrage ; une « condition » avertit et laisse continuer.
 */
export interface RuleResponse {
  type: 'REGULATION' | 'CONDITION'
  key: string
  params?: Record<string, string>
}

export const MINIMUM_TEAMS = 4

/** Contrôles avant démarrage du parcours « nombre de parties non défini » en équipes formées. */
export function checkStart(state: ContestState): RuleResponse[] {
  const responses: RuleResponse[] = []
  const teams = state.teams.length
  if (teams < MINIMUM_TEAMS) {
    responses.push({ type: 'REGULATION', key: 'framing_rules_four_teams_minumum' })
  }
  if (teams % 2 !== 0) {
    responses.push({ type: 'CONDITION', key: 'framing_no_limit_impair_composition' })
  }
  return responses
}
