import { FORMATION_SIZE, validateConfiguration, type ContestConfiguration } from './configuration'
import { generatePlayerName } from './names'
import { computeTeamStats, teamRanking, WINNER_POINTS } from './ranking'
import { MINIMUM_TEAMS } from './rules'
import { createRng, randomInt, shuffle, type Rng } from './rng'
import {
  CONTEST_FILE_FORMAT,
  CONTEST_FILE_VERSION,
  ContestError,
  type ContestAction,
  type ContestFile,
  type ContestState,
  type ContestStatus,
  type Party,
  type Round,
  type Team
} from './types'

export const MAX_SIMULATED_TEAMS = 512
export const MAX_TERRAINS = 500

export function isEditable(status: ContestStatus): boolean {
  return status === 'WAITING' || status === 'READY'
}

export function isInProgress(status: ContestStatus): boolean {
  return status === 'START'
}

// ---------------------------------------------------------------------------
// Fichier de concours
// ---------------------------------------------------------------------------

export function createContestFile(params: {
  id: string
  name: string
  configuration: ContestConfiguration
  now: Date
}): ContestFile {
  const name = params.name.trim()
  if (name.length === 0) throw new ContestError('contest_name_not_defined')
  const error = validateConfiguration(params.configuration)
  if (error) throw new ContestError(error)
  const timestamp = params.now.toISOString()
  return {
    format: CONTEST_FILE_FORMAT,
    version: CONTEST_FILE_VERSION,
    id: params.id,
    name,
    createdAt: timestamp,
    updatedAt: timestamp,
    configuration: { ...params.configuration },
    actions: [],
    redo: []
  }
}

export function initialState(file: ContestFile): ContestState {
  return {
    id: file.id,
    name: file.name,
    configuration: file.configuration,
    status: 'WAITING',
    teams: [],
    nextTeamId: 1,
    startOrder: [],
    rounds: [],
    autoNextRound: file.version === 1,
    terrains: 0
  }
}

/** Recalcule l'état du concours en rejouant toutes ses actions. */
export function replay(file: ContestFile): ContestState {
  return file.actions.reduce(applyAction, initialState(file))
}

/**
 * Ajoute une action à l'historique après l'avoir validée ; vide la pile « rétablir ».
 * Le tirage d'un tour et la saisie d'un résultat gardent leur heure, pour la durée des parties.
 */
export function dispatch(file: ContestFile, action: ContestAction, now: Date): ContestFile {
  const timed =
    action.type === 'start' || action.type === 'nextRound' || action.type === 'setResult' || action.type === 'setTerrains'
      ? { ...action, at: now.toISOString() }
      : action
  applyAction(replay(file), timed)
  return { ...file, actions: [...file.actions, timed], redo: [], updatedAt: now.toISOString() }
}

export function canUndo(file: ContestFile): boolean {
  return file.actions.length > 0
}

export function canRedo(file: ContestFile): boolean {
  return file.redo.length > 0
}

export function undo(file: ContestFile, now: Date): ContestFile {
  const last = file.actions.at(-1)
  if (!last) return file
  return {
    ...file,
    actions: file.actions.slice(0, -1),
    redo: [...file.redo, last],
    updatedAt: now.toISOString()
  }
}

export function redo(file: ContestFile, now: Date): ContestFile {
  const next = file.redo.at(-1)
  if (!next) return file
  return {
    ...file,
    actions: [...file.actions, next],
    redo: file.redo.slice(0, -1),
    updatedAt: now.toISOString()
  }
}

// ---------------------------------------------------------------------------
// Application d'une action
// ---------------------------------------------------------------------------

export function applyAction(state: ContestState, action: ContestAction): ContestState {
  switch (action.type) {
    case 'addTeam':
      return addTeam(state, action.players)
    case 'removeTeam':
      return removeTeam(state, action.teamId)
    case 'simulate':
      return simulate(state, action.count, createRng(action.seed))
    case 'start':
      return start(state, createRng(action.seed), action.at ?? null)
    case 'setResult':
      return setResult(state, action.partyId, action.winner, action.loserScore, createRng(action.seed), action.at ?? null)
    case 'nextRound':
      return nextRound(state, createRng(action.seed), action.at ?? null)
    case 'setTerrains':
      return setTerrains(state, action.count, action.at ?? null)
    case 'finish':
      return finish(state)
  }
}

function statusForTeams(teamCount: number): ContestStatus {
  return teamCount >= MINIMUM_TEAMS ? 'READY' : 'WAITING'
}

function assertEditable(state: ContestState): void {
  if (!isEditable(state.status)) throw new ContestError('contest_not_editable')
}

function addTeam(state: ContestState, rawPlayers: readonly string[]): ContestState {
  assertEditable(state)
  // Comme dans l'ancienne version, une équipe peut être inscrite incomplète :
  // de 1 joueur jusqu'au nombre prévu par la formation. Les champs vides sont ignorés.
  const size = FORMATION_SIZE[state.configuration.formation]
  const players = rawPlayers.map((name) => name.trim()).filter((name) => name.length > 0)
  if (players.length === 0 || players.length > size) {
    throw new ContestError('complete_form')
  }
  const inTeam = new Set<string>()
  for (const name of players) {
    const key = name.toLowerCase()
    if (inTeam.has(key)) throw new ContestError('contest_add_player_exception_username_already_used', { name })
    inTeam.add(key)
  }
  const taken = new Set(state.teams.flatMap((team) => team.players.map((p) => p.toLowerCase())))
  const duplicate = players.find((name) => taken.has(name.toLowerCase()))
  if (duplicate) {
    throw new ContestError('contest_add_team_exception_players_already_in_list', { username: duplicate })
  }
  const teams = [...state.teams, { id: state.nextTeamId, players }]
  return { ...state, teams, nextTeamId: state.nextTeamId + 1, status: statusForTeams(teams.length) }
}

function removeTeam(state: ContestState, teamId: number): ContestState {
  assertEditable(state)
  if (!state.teams.some((team) => team.id === teamId)) throw new ContestError('contest_team_not_found')
  const teams = state.teams.filter((team) => team.id !== teamId)
  return { ...state, teams, status: statusForTeams(teams.length) }
}

function simulate(state: ContestState, count: number, rng: Rng): ContestState {
  assertEditable(state)
  if (!Number.isInteger(count) || count < 1 || count > MAX_SIMULATED_TEAMS) {
    throw new ContestError('simulate_invalid_count', { max: String(MAX_SIMULATED_TEAMS) })
  }
  const size = FORMATION_SIZE[state.configuration.formation]
  const taken = new Set(state.teams.flatMap((team) => team.players.map((p) => p.toLowerCase())))
  let next = state
  for (let i = 0; i < count; i++) {
    const players: string[] = []
    for (let p = 0; p < size; p++) {
      const name = generatePlayerName(rng, taken)
      taken.add(name.toLowerCase())
      players.push(name)
    }
    next = addTeam(next, players)
  }
  return next
}

function start(state: ContestState, rng: Rng, at: string | null): ContestState {
  if (state.status !== 'READY') throw new ContestError('contest_not_ready')
  const startOrder = shuffle(
    state.teams.map((team) => team.id),
    rng
  )
  const started: ContestState = { ...state, status: 'START', startOrder, rounds: [] }
  return { ...started, rounds: [generateRound(started, 1, rng, at)] }
}

/**
 * Tour suivant du parcours « nombre de parties non défini » en équipes formées :
 * les équipes sont appariées dans l'ordre du classement (1re contre 2e, 3e contre 4e…).
 * Si leur nombre est impair, une équipe est exemptée et gagne 13 à 6 : elle est tirée
 * au sort parmi celles qui ont eu le moins d'exemptions.
 */
export function generateRound(state: ContestState, number: number, rng: Rng, drawnAt: string | null = null): Round {
  let order = teamRanking(state).map((rank) => rank.team.id)
  let bye: number | null = null
  if (order.length % 2 !== 0) {
    const stats = computeTeamStats(state)
    const byes = (id: number): number => stats.get(id)?.byes ?? 0
    const fewest = Math.min(...order.map(byes))
    const candidates = order.filter((id) => byes(id) === fewest)
    bye = candidates[randomInt(rng, candidates.length)] ?? null
    order = order.filter((id) => id !== bye)
  }
  const parties: Party[] = []
  for (let i = 0; i + 1 < order.length; i += 2) {
    // Avec des terrains : les premières parties reçoivent les terrains 1, 2… ; les autres attendent.
    const index = parties.length
    const terrain = state.terrains > 0 && index < state.terrains ? index + 1 : null
    const waiting = state.terrains > 0 && terrain === null
    parties.push({
      id: `r${number}-p${index + 1}`,
      round: number,
      teamA: order[i] as number,
      teamB: order[i + 1] as number,
      winner: null,
      pointsA: null,
      pointsB: null,
      drawnAt,
      finishedAt: null,
      terrain,
      startedAt: waiting ? null : drawnAt
    })
  }
  return { number, parties, bye }
}

/** Partie qui attend qu'un terrain se libère pour commencer. */
export function isWaitingForTerrain(party: Party): boolean {
  return party.winner === null && party.terrain === null && party.startedAt === null && party.drawnAt !== null
}

/**
 * Donne les terrains libres (de 1 au nombre de terrains) aux parties en attente du tour en cours,
 * dans l'ordre des parties. Sans terrains (0), les parties en attente commencent simplement.
 */
function assignFreeTerrains(state: ContestState, at: string | null): ContestState {
  const current = state.rounds.at(-1)
  if (state.status !== 'START' || !current) return state
  const busy = new Set(current.parties.filter((p) => p.winner === null && p.terrain !== null).map((p) => p.terrain))
  const free: number[] = []
  for (let terrain = 1; terrain <= state.terrains; terrain++) if (!busy.has(terrain)) free.push(terrain)
  let changed = false
  const parties = current.parties.map((party) => {
    if (party.winner !== null || party.terrain !== null) return party
    if (state.terrains === 0) {
      if (party.startedAt !== null) return party
      changed = true
      return { ...party, startedAt: at }
    }
    const terrain = free.shift()
    if (terrain === undefined) return party
    changed = true
    return { ...party, terrain, startedAt: party.startedAt ?? at }
  })
  if (!changed) return state
  return { ...state, rounds: [...state.rounds.slice(0, -1), { ...current, parties }] }
}

/** Nombre de terrains, modifiable à tout moment : les parties en attente reçoivent aussitôt les terrains ajoutés. */
function setTerrains(state: ContestState, count: number, at: string | null): ContestState {
  if (state.status === 'FINISH') throw new ContestError('terrains_contest_finished')
  if (!Number.isInteger(count) || count < 0 || count > MAX_TERRAINS) {
    throw new ContestError('terrains_invalid_count', { max: String(MAX_TERRAINS) })
  }
  return assignFreeTerrains({ ...state, terrains: count }, at)
}

function setResult(
  state: ContestState,
  partyId: string,
  winner: number,
  loserScore: number,
  rng: Rng,
  at: string | null
): ContestState {
  if (state.status !== 'START') throw new ContestError('contest_not_in_progress')
  const current = state.rounds.at(-1)
  const party = current?.parties.find((p) => p.id === partyId)
  if (!current || !party) throw new ContestError('contest_party_not_found')
  if (party.winner !== null) throw new ContestError('contest_party_already_finished')
  if (winner !== party.teamA && winner !== party.teamB) throw new ContestError('contest_party_invalid_winner')
  if (!Number.isInteger(loserScore) || loserScore < 0 || loserScore >= WINNER_POINTS) {
    throw new ContestError('contest_party_invalid_score')
  }
  const finished: Party = {
    ...party,
    winner,
    pointsA: winner === party.teamA ? WINNER_POINTS : loserScore,
    pointsB: winner === party.teamB ? WINNER_POINTS : loserScore,
    finishedAt: at
  }
  const round: Round = {
    ...current,
    parties: current.parties.map((p) => (p.id === partyId ? finished : p))
  }
  // Le terrain libéré passe à la première partie qui l'attendait.
  const updated = assignFreeTerrains({ ...state, rounds: [...state.rounds.slice(0, -1), round] }, at)
  // Anciens fichiers seulement : le tour suivant était tiré tout de suite.
  if (!state.autoNextRound || !isRoundComplete(updated)) return updated
  return { ...updated, rounds: [...updated.rounds, generateRound(updated, round.number + 1, rng, at)] }
}

/**
 * Tirage du tour suivant, lancé par l'organisateur une fois toutes les parties du tour jouées.
 * Rien n'est tiré d'avance : si le concours s'arrête là, l'exemption d'un tour jamais joué
 * ne donne pas une victoire de plus à une équipe.
 */
function nextRound(state: ContestState, rng: Rng, at: string | null): ContestState {
  if (state.status !== 'START') throw new ContestError('contest_not_in_progress')
  const last = state.rounds.at(-1)
  if (!last || !isRoundComplete(state)) throw new ContestError('contest_round_not_complete')
  return { ...state, rounds: [...state.rounds, generateRound(state, last.number + 1, rng, at)] }
}

/**
 * Termine le concours. Un dernier tour tiré mais pas commencé est retiré ;
 * un tour commencé doit être terminé, pour que toutes les équipes aient joué autant de parties.
 */
function finish(state: ContestState): ContestState {
  if (state.status !== 'START') throw new ContestError('contest_not_in_progress')
  const last = state.rounds.at(-1)
  const unplayed = last !== undefined && last.parties.every((party) => party.winner === null)
  if (!unplayed && !state.autoNextRound && !isRoundComplete(state)) {
    throw new ContestError('contest_round_not_complete')
  }
  return { ...state, status: 'FINISH', rounds: unplayed ? state.rounds.slice(0, -1) : state.rounds }
}

// ---------------------------------------------------------------------------
// Lectures
// ---------------------------------------------------------------------------

export function findTeam(state: ContestState, teamId: number): Team | undefined {
  return state.teams.find((team) => team.id === teamId)
}

/** Toutes les parties du dernier tour ont un résultat : le tour suivant peut être tiré. */
export function isRoundComplete(state: ContestState): boolean {
  const last = state.rounds.at(-1)
  return state.status === 'START' && last !== undefined && last.parties.every((party) => party.winner !== null)
}

/** Le concours peut être terminé : tour en cours fini, ou tiré sans qu'aucune partie n'ait été jouée. */
export function canFinish(state: ContestState): boolean {
  if (state.status !== 'START') return false
  const last = state.rounds.at(-1)
  return state.autoNextRound || isRoundComplete(state) || (last?.parties.every((party) => party.winner === null) ?? true)
}

/**
 * Durée d'une partie en minutes : du tirage de son tour à la saisie du résultat, ou jusqu'à
 * maintenant si elle est en cours. Inconnue (null) pour les parties enregistrées sans heure.
 */
export function partyMinutes(party: Party, now: Date): number | null {
  const began = party.startedAt ?? party.drawnAt
  if (!began || isWaitingForTerrain(party)) return null
  const end = party.finishedAt ? Date.parse(party.finishedAt) : party.winner === null ? now.getTime() : NaN
  const start = Date.parse(began)
  if (Number.isNaN(start) || Number.isNaN(end)) return null
  return Math.max(0, Math.floor((end - start) / 60000))
}

/** Parties du tour en cours qui n'ont pas encore de résultat. */
export function partiesInProgress(state: ContestState): Party[] {
  if (state.status !== 'START') return []
  return state.rounds.at(-1)?.parties.filter((party) => party.winner === null) ?? []
}

/** Partie en cours de l'équipe, s'il y en a une. */
export function currentPartyOf(state: ContestState, teamId: number): Party | undefined {
  return partiesInProgress(state).find((party) => party.teamA === teamId || party.teamB === teamId)
}

/** Équipes dans l'ordre d'affichage : ordre du tirage une fois le concours lancé. */
export function displayedTeams(state: ContestState): Team[] {
  if (state.startOrder.length === 0) return state.teams
  return state.startOrder
    .map((id) => findTeam(state, id))
    .filter((team): team is Team => team !== undefined)
}

export function playerCount(state: ContestState): number {
  return state.teams.reduce((sum, team) => sum + team.players.length, 0)
}
