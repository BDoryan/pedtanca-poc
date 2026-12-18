import { useEffect, useRef, useState } from 'react'
import { isWaitingForTerrain, partiesInProgress, type ContestState, type Party } from '@engine/index'
import { t } from '@shared/i18n'
import { Num } from '../components/ui'
import { RankingTable } from '../components/RankingTable'
import { useContest } from '../lib/contests'

const SCROLL_SPEED = 40 // pixels par seconde
const PAUSE_MS = 3000

/**
 * Défilement automatique de haut en bas puis de bas en haut quand le contenu dépasse l'écran,
 * comme sur les écrans publics de l'ancienne version.
 */
function useAutoScroll(ref: React.RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const element = ref.current
    if (!element) return
    let direction = 1
    let pausedUntil = performance.now() + PAUSE_MS
    let last = performance.now()
    let position = 0
    let frame = 0
    const tick = (now: number) => {
      const elapsed = now - last
      last = now
      const max = element.scrollHeight - element.clientHeight
      if (max <= 0) {
        position = 0
        element.scrollTop = 0
      } else if (now >= pausedUntil) {
        position = Math.min(max, Math.max(0, position + (direction * SCROLL_SPEED * elapsed) / 1000))
        element.scrollTop = position
        if (position >= max || position <= 0) {
          direction = position >= max ? -1 : 1
          pausedUntil = now + PAUSE_MS
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [ref])
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10_000)
    return () => clearInterval(timer)
  }, [])
  return <span className="clock">{now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
}

function PublicHeader({ state, subtitle }: { state: ContestState | undefined; subtitle: string }) {
  const round = state?.rounds.at(-1)?.number
  return (
    <header className="public-header">
      <div>
        <h1>{state?.name}</h1>
        <div className="public-subtitle">
          {subtitle}
          {round !== undefined && state?.status === 'START' && ` · ${t('turn', { round })}`}
        </div>
      </div>
      <Clock />
    </header>
  )
}

function Confrontation({ state, party }: { state: ContestState; party: Party }) {
  const { teamA, teamB } = party
  const players = (id: number) => state.teams.find((team) => team.id === id)?.players.join(', ') ?? ''
  const side = (id: number) => (
    <div className="side">
      <Num value={id} size={68} />
      <div>
        <div className="team-id">{t('team', { id })}</div>
        <div className="team-players">{players(id)}</div>
      </div>
    </div>
  )
  return (
    <div className={`confrontation${isWaitingForTerrain(party) ? ' waiting' : ''}`}>
      {party.terrain !== null && <div className="confrontation-terrain">{t('terrain', { number: party.terrain })}</div>}
      {isWaitingForTerrain(party) && <div className="confrontation-terrain waiting">{t('terrain_waiting')}</div>}
      {side(teamA)}
      <div className="versus">{t('versus')}</div>
      {side(teamB)}
    </div>
  )
}

/** Écran public des parties lancées (ContestPartiesWindow), lisible de loin. */
export function PublicPartiesWindow({ contestId }: { contestId: string }) {
  const { state } = useContest(contestId)
  const ref = useRef<HTMLDivElement>(null)
  useAutoScroll(ref)
  const parties = state ? partiesInProgress(state) : []
  return (
    <div className="public-window">
      <PublicHeader state={state} subtitle={t('public_parties_title')} />
      <div className="scroll-area" ref={ref}>
        {parties.length === 0 ? (
          <div className="empty">{state?.status === 'START' ? t('public_waiting_draw') : t('no_parties_in_progress')}</div>
        ) : (
          <div className="confrontations">
            {state &&
              parties.map((party) => <Confrontation key={party.id} state={state} party={party} />)}
          </div>
        )}
      </div>
    </div>
  )
}

/** Écran public du classement (ContestRankingWindow). */
export function PublicRankingWindow({ contestId }: { contestId: string }) {
  const { state } = useContest(contestId)
  const ref = useRef<HTMLDivElement>(null)
  useAutoScroll(ref)
  return (
    <div className="public-window">
      <PublicHeader state={state} subtitle={t('public_ranking_title')} />
      <div className="scroll-area" ref={ref}>
        {state && (
          <div className="ranking-card card">
            <RankingTable state={state} big />
          </div>
        )}
      </div>
    </div>
  )
}
