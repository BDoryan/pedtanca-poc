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

/** Durée lisible : « 42 min », « 1 h 05 ». */
export function formatMinutes(minutes: number): string {
  if (minutes < 1) return t('duration_under_minute')
  if (minutes < 60) return t('duration_minutes', { minutes: String(minutes) })
  return t('duration_hours', { hours: String(Math.floor(minutes / 60)), minutes: String(minutes % 60).padStart(2, '0') })
}

export function formatDifference(value: number): string {
  return value > 0 ? `+${value}` : String(value)
}
