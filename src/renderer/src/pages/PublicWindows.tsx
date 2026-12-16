import { useEffect, useRef } from 'react'
import { partiesInProgress, type ContestState } from '@engine/index'
import { t } from '@shared/i18n'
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

function Confrontation({ state, teamA, teamB }: { state: ContestState; teamA: number; teamB: number }) {
  const players = (id: number) => state.teams.find((team) => team.id === id)?.players.join(', ') ?? ''
  return (
    <div className="confrontation">
      <div className="team-id">{t('team', { id: teamA })}</div>
      <div className="team-players">{players(teamA)}</div>
      <div className="versus">{t('versus')}</div>
      <div className="team-id">{t('team', { id: teamB })}</div>
      <div className="team-players">{players(teamB)}</div>
    </div>
  )
}

/** Écran public des parties lancées (ContestPartiesWindow). */
export function PublicPartiesWindow({ contestId }: { contestId: string }) {
  const { state } = useContest(contestId)
  const ref = useRef<HTMLDivElement>(null)
  useAutoScroll(ref)
  const parties = state ? partiesInProgress(state) : []
  return (
    <div className="public-window">
      <div className="scroll-area" ref={ref}>
        {state && <h1 className="public-title">{state.name.toUpperCase()}</h1>}
        {parties.length === 0 ? (
          <div className="empty">{t('no_parties_in_progress')}</div>
        ) : (
          <div className="confrontations">
            {state &&
              parties.map((party) => (
                <Confrontation key={party.id} state={state} teamA={party.teamA} teamB={party.teamB} />
              ))}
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
      <div className="scroll-area" ref={ref}>
        {state && (
          <>
            <h1 className="public-title">{state.name.toUpperCase()}</h1>
            <RankingTable state={state} big />
          </>
        )}
      </div>
    </div>
  )
}
