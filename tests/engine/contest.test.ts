import { describe, expect, it } from 'vitest'
import {
  canFinish,
  canRedo,
  canUndo,
  checkStart,
  ContestError,
  createContestFile,
  createRng,
  currentPartyOf,
  DEFAULT_CONFIGURATION,
  dispatch,
  isRoundComplete,
  partiesInProgress,
  partyMinutes,
  isWaitingForTerrain,
  playerRanking,
  redo,
  replay,
  shuffle,
  teamRanking,
  undo,
  validateConfiguration
} from '../../src/engine'
import { apply, drawNextRound, newContest, NOW, playCurrentRound, withTeams } from './helpers'

function errorKey(fn: () => unknown): string | undefined {
  try {
    fn()
  } catch (error) {
    if (error instanceof ContestError) return error.key
    throw error
  }
  return undefined
}

describe('création', () => {
  it('refuse un nom vide', () => {
    expect(
      errorKey(() =>
        createContestFile({ id: 'x', name: '   ', configuration: DEFAULT_CONFIGURATION, now: NOW })
      )
    ).toBe('contest_name_not_defined')
  })

  it("n'accepte que le parcours sans limite en équipes formées", () => {
    expect(validateConfiguration(DEFAULT_CONFIGURATION)).toBeNull()
    expect(validateConfiguration({ ...DEFAULT_CONFIGURATION, course: 'POOLS_DAM' })).toBe(
      'contest_configuration_not_available'
    )
    expect(validateConfiguration({ ...DEFAULT_CONFIGURATION, composition: 'SCRUM', formation: 'DOUBLETS' })).toBe(
      'contest_configuration_not_available'
    )
    expect(validateConfiguration({ ...DEFAULT_CONFIGURATION, formation: 'TRIPLETS' })).toBeNull()
  })
})

describe('inscriptions', () => {
  it('numérote les équipes à partir de 1 sans réutiliser un numéro', () => {
    let file = withTeams(3)
    file = apply(file, { type: 'removeTeam', teamId: 3 }, { type: 'addTeam', players: ['Nouveau'] })
    expect(replay(file).teams.map((team) => team.id)).toEqual([1, 2, 4])
  })

  it('passe en READY à partir de 4 équipes et revient en WAITING en dessous', () => {
    expect(replay(withTeams(3)).status).toBe('WAITING')
    const ready = withTeams(4)
    expect(replay(ready).status).toBe('READY')
    expect(replay(apply(ready, { type: 'removeTeam', teamId: 2 })).status).toBe('WAITING')
  })

  it('refuse un joueur déjà inscrit, sans tenir compte de la casse', () => {
    const file = withTeams(1)
    expect(errorKey(() => apply(file, { type: 'addTeam', players: ['joueur 1-1'] }))).toBe(
      'contest_add_team_exception_players_already_in_list'
    )
  })

  it('refuse deux fois le même joueur dans une équipe', () => {
    const file = newContest({ formation: 'DOUBLETS' })
    expect(errorKey(() => apply(file, { type: 'addTeam', players: ['Paul', 'PAUL'] }))).toBe(
      'contest_add_player_exception_username_already_used'
    )
  })

  it('accepte une équipe incomplète mais pas vide ni trop nombreuse', () => {
    const file = newContest({ formation: 'DOUBLETS' })
    const state = replay(apply(file, { type: 'addTeam', players: ['  ', 'Seul '] }))
    expect(state.teams[0]?.players).toEqual(['Seul'])
    expect(errorKey(() => apply(file, { type: 'addTeam', players: ['', ' '] }))).toBe('complete_form')
    expect(errorKey(() => apply(file, { type: 'addTeam', players: ['A', 'B', 'C'] }))).toBe('complete_form')
  })

  it('simule des équipes aux noms uniques', () => {
    const file = apply(newContest({ formation: 'TRIPLETS' }), { type: 'simulate', count: 40, seed: 7 })
    const state = replay(file)
    expect(state.teams).toHaveLength(40)
    const names = state.teams.flatMap((team) => team.players.map((p) => p.toLowerCase()))
    expect(new Set(names).size).toBe(120)
    expect(state.status).toBe('READY')
  })

  it("interdit toute inscription une fois le concours lancé", () => {
    const started = apply(withTeams(4), { type: 'start', seed: 1 })
    expect(errorKey(() => apply(started, { type: 'addTeam', players: ['Tard'] }))).toBe('contest_not_editable')
    expect(errorKey(() => apply(started, { type: 'removeTeam', teamId: 1 }))).toBe('contest_not_editable')
  })
})

describe('démarrage', () => {
  it('bloque sous 4 équipes et avertit si le nombre est impair', () => {
    expect(checkStart(replay(withTeams(3))).map((r) => r.type)).toEqual(['REGULATION', 'CONDITION'])
    expect(checkStart(replay(withTeams(5))).map((r) => r.key)).toEqual(['framing_no_limit_impair_composition'])
    expect(checkStart(replay(withTeams(6)))).toEqual([])
    expect(errorKey(() => apply(withTeams(3), { type: 'start', seed: 1 }))).toBe('contest_not_ready')
  })

  it("tire l'ordre au sort et apparie 1-2, 3-4… au premier tour", () => {
    const state = replay(apply(withTeams(6), { type: 'start', seed: 42 }))
    expect(state.status).toBe('START')
    expect([...state.startOrder].sort()).toEqual([1, 2, 3, 4, 5, 6])
    const round = state.rounds[0]
    expect(round?.bye).toBeNull()
    expect(round?.parties.map((p) => [p.teamA, p.teamB])).toEqual([
      [state.startOrder[0], state.startOrder[1]],
      [state.startOrder[2], state.startOrder[3]],
      [state.startOrder[4], state.startOrder[5]]
    ])
  })

  it("rejoue le même tirage à partir de la même graine", () => {
    const a = replay(apply(withTeams(10), { type: 'start', seed: 99 }))
    const b = replay(apply(withTeams(10), { type: 'start', seed: 99 }))
    expect(a.startOrder).toEqual(b.startOrder)
  })
})

describe('tours', () => {
  it('exempte une équipe si le nombre est impair et ne la fait pas jouer', () => {
    const state = replay(apply(withTeams(5), { type: 'start', seed: 3 }))
    const round = state.rounds[0]
    expect(round?.bye).not.toBeNull()
    expect(round?.parties).toHaveLength(2)
    const playing = round?.parties.flatMap((p) => [p.teamA, p.teamB]) ?? []
    expect(playing).not.toContain(round?.bye)
    const ranking = teamRanking(state)
    const byeRank = ranking.find((r) => r.team.id === round?.bye)
    expect(byeRank?.stats).toMatchObject({ wins: 1, pointsScored: 13, pointsConceded: 6, coursePoints: 1 })
  })

  it("répartit les exemptions : personne n'est exempté deux fois avant que tous l'aient été", () => {
    let file = apply(withTeams(5), { type: 'start', seed: 11 })
    for (let i = 0; i < 4; i++) file = drawNextRound(playCurrentRound(file, 5), i + 1)
    const byes = replay(file).rounds.map((round) => round.bye)
    expect(byes).toHaveLength(5)
    expect(new Set(byes).size).toBe(5)
  })

  it('enregistre un résultat 13 à N et refuse les scores invalides', () => {
    const file = apply(withTeams(4), { type: 'start', seed: 5 })
    const party = replay(file).rounds[0]?.parties[0]
    if (!party) throw new Error('pas de partie')
    expect(
      errorKey(() => apply(file, { type: 'setResult', partyId: party.id, winner: party.teamA, loserScore: 13, seed: 1 }))
    ).toBe('contest_party_invalid_score')
    expect(
      errorKey(() => apply(file, { type: 'setResult', partyId: party.id, winner: 999, loserScore: 3, seed: 1 }))
    ).toBe('contest_party_invalid_winner')
    const after = replay(apply(file, { type: 'setResult', partyId: party.id, winner: party.teamB, loserScore: 4, seed: 1 }))
    const done = after.rounds[0]?.parties[0]
    expect(done).toMatchObject({ winner: party.teamB, pointsA: 4, pointsB: 13 })
    expect(
      errorKey(() =>
        apply(
          apply(file, { type: 'setResult', partyId: party.id, winner: party.teamB, loserScore: 4, seed: 1 }),
          { type: 'setResult', partyId: party.id, winner: party.teamA, loserScore: 4, seed: 1 }
        )
      )
    ).toBe('contest_party_already_finished')
  })

  it("garde l'heure du tirage et du résultat pour la durée des parties", () => {
    const drawn = dispatch(withTeams(4), { type: 'start', seed: 5 }, new Date('2026-12-16T14:00:00Z'))
    const party = replay(drawn).rounds[0]?.parties[0]
    if (!party) throw new Error('pas de partie')
    expect(party).toMatchObject({ drawnAt: '2026-12-16T14:00:00.000Z', finishedAt: null })
    expect(partyMinutes(party, new Date('2026-12-16T14:25:30Z'))).toBe(25)

    const played = dispatch(
      drawn,
      { type: 'setResult', partyId: party.id, winner: party.teamA, loserScore: 7, seed: 1 },
      new Date('2026-12-16T14:42:10Z')
    )
    const done = replay(played).rounds[0]?.parties[0]
    if (!done) throw new Error('pas de partie')
    expect(done.finishedAt).toBe('2026-12-16T14:42:10.000Z')
    expect(partyMinutes(done, new Date('2026-12-16T18:00:00Z'))).toBe(42)

    // Fichier enregistré avant l'ajout des heures : pas de durée, et rien d'autre ne change.
    const old = { ...played, actions: played.actions.map(({ ...action }) => ('at' in action ? (delete action.at, action) : action)) }
    const oldParty = replay(old).rounds[0]?.parties[0]
    if (!oldParty) throw new Error('pas de partie')
    expect(partyMinutes(oldParty, new Date('2026-12-16T18:00:00Z'))).toBeNull()
    expect(oldParty).toMatchObject({ winner: party.teamA, pointsB: 7 })
  })

  it("attend que l'organisateur lance le tirage du tour suivant", () => {
    let file = apply(withTeams(5), { type: 'start', seed: 3 })
    const party = replay(file).rounds[0]?.parties[0]
    if (!party) throw new Error('pas de partie')
    // Tour commencé : pas de tirage possible.
    const started = apply(file, { type: 'setResult', partyId: party.id, winner: party.teamA, loserScore: 3, seed: 1 })
    expect(isRoundComplete(replay(started))).toBe(false)
    expect(errorKey(() => drawNextRound(started))).toBe('contest_round_not_complete')
    // Tour terminé : rien n'est tiré d'avance, aucune exemption n'est comptée.
    file = playCurrentRound(file, 6)
    const waiting = replay(file)
    expect(waiting.rounds).toHaveLength(1)
    expect(isRoundComplete(waiting)).toBe(true)
    expect(partiesInProgress(waiting)).toHaveLength(0)
    const wins = teamRanking(waiting).reduce((total, rank) => total + rank.stats.wins, 0)
    expect(wins).toBe(3) // 2 parties + l'exemption du tour 1
    const drawn = replay(drawNextRound(file))
    expect(drawn.rounds).toHaveLength(2)
    expect(drawn.rounds[1]?.number).toBe(2)
  })

  it('tire le tour suivant en appariant selon le classement', () => {
    let file = apply(withTeams(8), { type: 'start', seed: 8 })
    expect(replay(file).rounds).toHaveLength(1)
    file = drawNextRound(playCurrentRound(file, 6))
    const state = replay(file)
    expect(state.rounds).toHaveLength(2)
    const round2 = state.rounds[1]
    const winners = new Set(state.rounds[0]?.parties.map((p) => p.winner))
    // Les 4 gagnants (1 victoire) se rencontrent entre eux, les perdants aussi.
    for (const party of round2?.parties.slice(0, 2) ?? []) {
      expect(winners.has(party.teamA) && winners.has(party.teamB)).toBe(true)
    }
    for (const party of round2?.parties.slice(2) ?? []) {
      expect(winners.has(party.teamA) || winners.has(party.teamB)).toBe(false)
    }
  })

  it('suit les parties en cours et la partie de chaque équipe', () => {
    const file = apply(withTeams(4), { type: 'start', seed: 2 })
    const state = replay(file)
    expect(partiesInProgress(state)).toHaveLength(2)
    const party = state.rounds[0]?.parties[0]
    expect(currentPartyOf(state, party?.teamA ?? -1)?.id).toBe(party?.id)
  })
})

describe('terrains', () => {
  const at = (minutes: number) => new Date(Date.UTC(2026, 11, 19, 14, minutes))
  const current = (file: ReturnType<typeof withTeams>) => replay(file).rounds.at(-1)?.parties ?? []

  it('donne un terrain aux premières parties du tirage, les autres attendent', () => {
    const ready = dispatch(withTeams(10), { type: 'setTerrains', count: 3 }, at(0))
    const parties = current(dispatch(ready, { type: 'start', seed: 4 }, at(0)))
    expect(parties.map((party) => party.terrain)).toEqual([1, 2, 3, null, null])
    expect(parties.map(isWaitingForTerrain)).toEqual([false, false, false, true, true])
    expect(partyMinutes(parties[3]!, at(30))).toBeNull()
    expect(partyMinutes(parties[0]!, at(30))).toBe(30)
  })

  it('passe le terrain libéré à la première partie qui attend', () => {
    let file = dispatch(dispatch(withTeams(10), { type: 'setTerrains', count: 3 }, at(0)), { type: 'start', seed: 4 }, at(0))
    const second = current(file)[1]!
    file = dispatch(file, { type: 'setResult', partyId: second.id, winner: second.teamA, loserScore: 5, seed: 1 }, at(20))
    let parties = current(file)
    expect(parties[1]).toMatchObject({ terrain: 2, finishedAt: at(20).toISOString() })
    expect(parties[3]).toMatchObject({ terrain: 2, startedAt: at(20).toISOString() })
    expect(parties[4]?.terrain).toBeNull()
    expect(partyMinutes(parties[3]!, at(45))).toBe(25)

    const first = parties[0]!
    file = dispatch(file, { type: 'setResult', partyId: first.id, winner: first.teamB, loserScore: 2, seed: 1 }, at(30))
    parties = current(file)
    expect(parties[4]).toMatchObject({ terrain: 1, startedAt: at(30).toISOString() })
  })

  it('attribue tout de suite les terrains ajoutés en cours de tour, et retire l’attente sans terrains', () => {
    let file = dispatch(dispatch(withTeams(10), { type: 'setTerrains', count: 2 }, at(0)), { type: 'start', seed: 4 }, at(0))
    file = dispatch(file, { type: 'setTerrains', count: 4 }, at(10))
    expect(current(file).map((party) => party.terrain)).toEqual([1, 2, 3, 4, null])
    expect(current(file)[2]?.startedAt).toBe(at(10).toISOString())

    file = dispatch(file, { type: 'setTerrains', count: 0 }, at(15))
    const last = current(file)[4]!
    expect(last).toMatchObject({ terrain: null, startedAt: at(15).toISOString() })
    expect(isWaitingForTerrain(last)).toBe(false)
    // Annuler remet la partie en attente.
    expect(isWaitingForTerrain(current(undo(file, NOW))[4]!)).toBe(true)
  })

  it('refuse un nombre invalide et un concours terminé ; sans terrains, rien ne change', () => {
    expect(errorKey(() => apply(withTeams(4), { type: 'setTerrains', count: -1 }))).toBe('terrains_invalid_count')
    expect(errorKey(() => apply(withTeams(4), { type: 'setTerrains', count: 1.5 }))).toBe('terrains_invalid_count')
    const finished = apply(playCurrentRound(apply(withTeams(4), { type: 'start', seed: 2 })), { type: 'finish' })
    expect(errorKey(() => apply(finished, { type: 'setTerrains', count: 3 }))).toBe('terrains_contest_finished')
    const parties = current(apply(withTeams(6), { type: 'start', seed: 2 }))
    expect(parties.every((party) => party.terrain === null && !isWaitingForTerrain(party))).toBe(true)
  })
})

describe('fin du concours', () => {
  it('se termine après un tour complet, avec autant de parties pour chaque équipe', () => {
    let file = apply(withTeams(5), { type: 'start', seed: 4 })
    for (let i = 0; i < 3; i++) {
      file = playCurrentRound(file)
      if (i < 2) file = drawNextRound(file, i + 1)
    }
    expect(canFinish(replay(file))).toBe(true)
    const finished = replay(apply(file, { type: 'finish' }))
    expect(finished.status).toBe('FINISH')
    expect(finished.rounds).toHaveLength(3)
    // 3 tours : chaque équipe a 3 parties ou exemptions, aucune n'en a une de plus.
    for (const rank of teamRanking(finished)) expect(rank.stats.coursePoints).toBe(3)
  })

  it('retire un tour tiré mais pas commencé', () => {
    let file = apply(withTeams(5), { type: 'start', seed: 4 })
    file = drawNextRound(playCurrentRound(file))
    expect(replay(file).rounds).toHaveLength(2)
    const finished = replay(apply(file, { type: 'finish' }))
    expect(finished.status).toBe('FINISH')
    expect(finished.rounds).toHaveLength(1)
    for (const rank of teamRanking(finished)) expect(rank.stats.coursePoints).toBe(1)
  })

  it('refuse de terminer au milieu d’un tour commencé', () => {
    const file = apply(withTeams(4), { type: 'start', seed: 4 })
    const party = replay(file).rounds[0]?.parties[0]
    if (!party) throw new Error('pas de partie')
    const started = apply(file, { type: 'setResult', partyId: party.id, winner: party.teamA, loserScore: 2, seed: 1 })
    expect(canFinish(replay(started))).toBe(false)
    expect(errorKey(() => apply(started, { type: 'finish' }))).toBe('contest_round_not_complete')
  })
})

describe('anciens concours (fichiers de version 1)', () => {
  it('gardent le tirage automatique pour être relus à l’identique', () => {
    const legacy = { ...apply(withTeams(4), { type: 'start', seed: 4 }), version: 1 as const }
    const file = playCurrentRound(legacy)
    expect(replay(file).rounds).toHaveLength(2)
    expect(replay(apply(file, { type: 'finish' })).rounds).toHaveLength(1)
  })
})

describe('classement', () => {
  it('trie par points de parcours, victoires puis différence de points', () => {
    let file = apply(withTeams(4), { type: 'start', seed: 6 })
    const parties = replay(file).rounds[0]?.parties ?? []
    const [p1, p2] = parties
    if (!p1 || !p2) throw new Error('parties manquantes')
    file = apply(
      file,
      { type: 'setResult', partyId: p1.id, winner: p1.teamA, loserScore: 2, seed: 1 },
      { type: 'setResult', partyId: p2.id, winner: p2.teamB, loserScore: 10, seed: 1 }
    )
    const ranking = teamRanking(replay(file))
    expect(ranking.map((r) => r.team.id)).toEqual([p1.teamA, p2.teamB, p2.teamA, p1.teamB])
    expect(ranking[0]?.stats).toMatchObject({ wins: 1, losses: 0, pointsScored: 13, pointsConceded: 2 })
    expect(ranking.map((r) => r.position)).toEqual([1, 2, 3, 4])
  })

  it('classe chaque joueur avec les résultats de son équipe', () => {
    const file = playCurrentRound(apply(withTeams(4, { formation: 'DOUBLETS' }), { type: 'start', seed: 6 }))
    const players = playerRanking(replay(file))
    expect(players).toHaveLength(8)
    expect(players[0]?.stats.wins).toBe(1)
    expect(players.at(-1)?.stats.wins).toBe(0)
  })
})

describe('annuler / rétablir', () => {
  it('annule et rétablit les actions dans l’ordre', () => {
    const file = withTeams(4)
    expect(canUndo(file)).toBe(true)
    expect(canRedo(file)).toBe(false)
    const undone = undo(undo(file, NOW), NOW)
    expect(replay(undone).teams).toHaveLength(2)
    expect(canRedo(undone)).toBe(true)
    const redone = redo(undone, NOW)
    expect(replay(redone).teams).toHaveLength(3)
    expect(replay(redo(redone, NOW)).teams).toHaveLength(4)
  })

  it('vide la pile « rétablir » après une nouvelle action', () => {
    const undone = undo(withTeams(4), NOW)
    const next = dispatch(undone, { type: 'addTeam', players: ['Autre'] }, NOW)
    expect(canRedo(next)).toBe(false)
  })

  it('annuler retire le tirage, puis le dernier résultat', () => {
    let file = apply(withTeams(4), { type: 'start', seed: 9 })
    file = drawNextRound(playCurrentRound(file))
    expect(replay(file).rounds).toHaveLength(2)
    const undrawn = undo(file, NOW)
    expect(replay(undrawn).rounds).toHaveLength(1)
    const undone = replay(undo(undrawn, NOW))
    expect(undone.rounds).toHaveLength(1)
    expect(undone.rounds[0]?.parties.filter((p) => p.winner === null)).toHaveLength(1)
  })
})

describe('tirage aléatoire', () => {
  it('le mélange de Fisher-Yates peut placer chaque élément partout', () => {
    const rng = createRng(1234)
    const positions = new Map<number, Set<number>>()
    for (let i = 0; i < 2000; i++) {
      shuffle([0, 1, 2, 3], rng).forEach((value, index) => {
        if (!positions.has(value)) positions.set(value, new Set())
        positions.get(value)?.add(index)
      })
    }
    for (const seen of positions.values()) expect(seen.size).toBe(4)
  })
})
