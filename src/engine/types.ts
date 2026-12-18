import type { ContestConfiguration } from './configuration'

/** Cycle de vie d'un concours (mêmes états que l'ancienne version). */
export type ContestStatus = 'WAITING' | 'READY' | 'START' | 'FINISH'

export interface Team {
  /** Numéro d'équipe, attribué à l'inscription et jamais réutilisé. */
  id: number
  players: string[]
}

export interface Party {
  id: string
  round: number
  teamA: number
  teamB: number
  winner: number | null
  pointsA: number | null
  pointsB: number | null
  /** Heure du tirage du tour (ISO 8601), absente des fichiers enregistrés avant son ajout. */
  drawnAt: string | null
  /**
   * Terrain où se joue la partie (1, 2…), ou null : concours sans terrains, ou partie en attente
   * qu'un terrain se libère.
   */
  terrain: number | null
  /** Heure à laquelle la partie a commencé : le tirage, ou l'attribution de son terrain si elle a attendu. */
  startedAt: string | null
  /** Heure de la saisie du résultat. */
  finishedAt: string | null
}

export interface Round {
  number: number
  parties: Party[]
  /** Équipe exempte de ce tour, déclarée gagnante 13 à 6. */
  bye: number | null
}

export interface Stats {
  wins: number
  losses: number
  pointsScored: number
  pointsConceded: number
  partiesPlayed: number
  /** Points de parcours : un par partie jouée et un par exemption. */
  coursePoints: number
  byes: number
}

/** Actions enregistrées dans l'historique d'un concours. */
export type ContestAction =
  | { type: 'addTeam'; players: string[] }
  | { type: 'removeTeam'; teamId: number }
  | { type: 'simulate'; count: number; seed: number }
  | { type: 'start'; seed: number; at?: string }
  | { type: 'setResult'; partyId: string; winner: number; loserScore: number; seed: number; at?: string }
  | { type: 'nextRound'; seed: number; at?: string }
  | { type: 'setTerrains'; count: number; at?: string }
  | { type: 'finish' }

export const CONTEST_FILE_FORMAT = 'petanquemanager/contest'
/**
 * 1 : le tour suivant était tiré automatiquement dès la dernière partie saisie.
 * 2 : l'organisateur lance lui-même le tirage de chaque tour (action « nextRound »).
 */
export const CONTEST_FILE_VERSION = 2
export type ContestFileVersion = 1 | 2

/** Ce qui est enregistré sur disque : la configuration et l'historique des actions. */
export interface ContestFile {
  format: typeof CONTEST_FILE_FORMAT
  version: ContestFileVersion
  id: string
  name: string
  createdAt: string
  updatedAt: string
  configuration: ContestConfiguration
  actions: ContestAction[]
  /** Actions annulées, rejouables par « rétablir ». */
  redo: ContestAction[]
}

/** État calculé en rejouant l'historique. */
export interface ContestState {
  id: string
  name: string
  configuration: ContestConfiguration
  status: ContestStatus
  /** Équipes dans l'ordre d'inscription. */
  teams: Team[]
  nextTeamId: number
  /** Ordre tiré au sort au démarrage ; départage les égalités au classement. */
  startOrder: number[]
  rounds: Round[]
  /** Fichiers de version 1 : le tour suivant est tiré dès que le tour en cours est terminé. */
  autoNextRound: boolean
  /** Nombre de terrains disponibles ; 0 : le concours ne gère pas les terrains. */
  terrains: number
}

/** Erreur métier : `key` est une clé de traduction, `params` ses variables (%nom%). */
export class ContestError extends Error {
  readonly key: string
  readonly params: Record<string, string>

  constructor(key: string, params: Record<string, string> = {}) {
    super(key)
    this.name = 'ContestError'
    this.key = key
    this.params = params
  }
}
