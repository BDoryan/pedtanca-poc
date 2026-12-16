import type { ContestState, ContestStatus, Party, Team } from '@engine/index'
import { t } from '@shared/i18n'

const STATUS_KEYS: Record<ContestStatus, string> = {
  WAITING: 'contest_state_waiting',
  READY: 'contest_state_ready',
  START: 'contest_state_start',
  FINISH: 'contest_state_finish'
}

export function statusLabel(status: ContestStatus): string {
  return t(STATUS_KEYS[status])
}

export function teamLabel(teamId: number): string {
  return t('team', { id: teamId })
}

export function playersOf(state: ContestState, teamId: number): string {
  return state.teams.find((team: Team) => team.id === teamId)?.players.join(', ') ?? ''
}

export type PartySide = 'winner' | 'loser' | null

export function sideOf(party: Party, teamId: number): PartySide {
  if (party.winner === null) return null
  return party.winner === teamId ? 'winner' : 'loser'
}

export function formatDifference(value: number): string {
  return value > 0 ? `+${value}` : String(value)
}
