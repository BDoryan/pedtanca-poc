import type { ContestState, Stats, Team } from './types'

/** Score d'une partie gagnée, et score d'une exemption (13 à 6), comme dans l'ancienne version. */
export const WINNER_POINTS = 13
export const BYE_POINTS_CONCEDED = 6

export function emptyStats(): Stats {
  return {
    wins: 0,
    losses: 0,
    pointsScored: 0,
    pointsConceded: 0,
    partiesPlayed: 0,
    coursePoints: 0,
    byes: 0
  }
}

export function pointsDifference(stats: Stats): number {
  return stats.pointsScored - stats.pointsConceded
}

/** Statistiques de chaque équipe, calculées à partir des tours joués. */
export function computeTeamStats(state: ContestState): Map<number, Stats> {
  const stats = new Map<number, Stats>()
  for (const team of state.teams) stats.set(team.id, emptyStats())
  const get = (id: number): Stats => {
    let s = stats.get(id)
    if (!s) {
      s = emptyStats()
      stats.set(id, s)
    }
    return s
  }

  for (const round of state.rounds) {
    if (round.bye !== null) {
      const s = get(round.bye)
      s.wins++
      s.byes++
      s.coursePoints++
      s.pointsScored += WINNER_POINTS
      s.pointsConceded += BYE_POINTS_CONCEDED
    }
    for (const party of round.parties) {
      if (party.winner === null || party.pointsA === null || party.pointsB === null) continue
      const a = get(party.teamA)
      const b = get(party.teamB)
      a.partiesPlayed++
      b.partiesPlayed++
      a.coursePoints++
      b.coursePoints++
      a.pointsScored += party.pointsA
      a.pointsConceded += party.pointsB
      b.pointsScored += party.pointsB
      b.pointsConceded += party.pointsA
      if (party.winner === party.teamA) {
        a.wins++
        b.losses++
      } else {
        b.wins++
        a.losses++
      }
    }
  }
  return stats
}

/** Ordre du classement : points de parcours, puis victoires, puis différence de points. */
export function compareStats(a: Stats, b: Stats): number {
  return (
    b.coursePoints - a.coursePoints ||
    b.wins - a.wins ||
    pointsDifference(b) - pointsDifference(a)
  )
}

/** Ordre de référence pour départager les égalités : tirage du démarrage, sinon inscription. */
function baseOrder(state: ContestState): Team[] {
  if (state.startOrder.length === 0) return state.teams
  const byId = new Map(state.teams.map((team) => [team.id, team]))
  return state.startOrder.map((id) => byId.get(id)).filter((team): team is Team => team !== undefined)
}

export interface TeamRank {
  position: number
  team: Team
  stats: Stats
}

export function teamRanking(state: ContestState): TeamRank[] {
  const stats = computeTeamStats(state)
  const ordered = baseOrder(state)
    .map((team, index) => ({ team, index, stats: stats.get(team.id) ?? emptyStats() }))
    .sort((x, y) => compareStats(x.stats, y.stats) || x.index - y.index)
  return ordered.map((entry, i) => ({ position: i + 1, team: entry.team, stats: entry.stats }))
}

export interface PlayerRank {
  position: number
  player: string
  teamId: number
  stats: Stats
}

/** Classement par joueurs : chaque joueur reprend les résultats de son équipe. */
export function playerRanking(state: ContestState): PlayerRank[] {
  const stats = computeTeamStats(state)
  const ordered = baseOrder(state)
    .flatMap((team) => team.players.map((player) => ({ player, team })))
    .map((entry, index) => ({ ...entry, index, stats: stats.get(entry.team.id) ?? emptyStats() }))
    .sort((x, y) => compareStats(x.stats, y.stats) || x.index - y.index)
  return ordered.map((entry, i) => ({
    position: i + 1,
    player: entry.player,
    teamId: entry.team.id,
    stats: entry.stats
  }))
}
