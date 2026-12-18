import {
  createContestFile,
  DEFAULT_CONFIGURATION,
  dispatch,
  replay,
  type ContestAction,
  type ContestConfiguration,
  type ContestFile
} from '../../src/engine'

export const NOW = new Date('2026-12-16T10:00:00Z')

export function newContest(configuration: Partial<ContestConfiguration> = {}): ContestFile {
  return createContestFile({
    id: 'test',
    name: 'Concours du dimanche',
    configuration: { ...DEFAULT_CONFIGURATION, ...configuration },
    now: NOW
  })
}

export function apply(file: ContestFile, ...actions: ContestAction[]): ContestFile {
  return actions.reduce((current, action) => dispatch(current, action, NOW), file)
}

export function withTeams(count: number, configuration: Partial<ContestConfiguration> = {}): ContestFile {
  const file = newContest(configuration)
  const size = { ONE_ON_ONE: 1, DOUBLETS: 2, TRIPLETS: 3 }[configuration.formation ?? 'ONE_ON_ONE']
  const actions: ContestAction[] = []
  for (let t = 1; t <= count; t++) {
    actions.push({
      type: 'addTeam',
      players: Array.from({ length: size }, (_, p) => `Joueur ${t}-${p + 1}`)
    })
  }
  return apply(file, ...actions)
}

/** Termine toutes les parties du tour en cours : l'équipe A gagne 13 à `loserScore`. */
export function playCurrentRound(file: ContestFile, loserScore = 7, seed = 1): ContestFile {
  const state = replay(file)
  const round = state.rounds.at(-1)
  if (!round) throw new Error('aucun tour')
  let current = file
  for (const party of round.parties) {
    current = dispatch(
      current,
      { type: 'setResult', partyId: party.id, winner: party.teamA, loserScore, seed },
      NOW
    )
  }
  return current
}

/** Tirage du tour suivant, lancé par l'organisateur. */
export function drawNextRound(file: ContestFile, seed = 1): ContestFile {
  return dispatch(file, { type: 'nextRound', seed }, NOW)
}
