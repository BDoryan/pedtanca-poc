import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { faCrosshairs, faUpDownLeftRight } from '@fortawesome/free-solid-svg-icons'
import type { ContestState } from '@engine/index'
import { t } from '@shared/i18n'
import { clampZoom } from '../lib/zoom'
import { Icon, Num } from './ui'
import { PartyCard } from './PartyCard'
import { RankingTable } from './RankingTable'

const DRAG_THRESHOLD = 6

interface PanZoomProps {
  zoom: number
  setZoom: (zoom: number) => void
  children: ReactNode
}

/**
 * Surface déplaçable comme un diagramme : cliquer-glisser pour se déplacer en X et en Y,
 * molette pour défiler (Maj + molette en horizontal), Ctrl + molette pour zoomer autour du pointeur,
 * flèches du clavier quand la surface a le focus.
 */
function PanZoomViewport({ zoom, setZoom, children }: PanZoomProps) {
  const ref = useRef<HTMLDivElement>(null)
  const zoomRef = useRef(zoom)
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const anchor = useRef<{ x: number; y: number; left: number; top: number; from: number } | null>(null)
  const [panning, setPanning] = useState(false)

  zoomRef.current = zoom

  // Après un zoom à la molette, le point sous le pointeur reste en place.
  useLayoutEffect(() => {
    const element = ref.current
    const point = anchor.current
    if (!element || !point) return
    anchor.current = null
    const ratio = zoom / point.from
    element.scrollLeft = (point.left + point.x) * ratio - point.x
    element.scrollTop = (point.top + point.y) * ratio - point.y
  }, [zoom])

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return
      event.preventDefault()
      const current = zoomRef.current
      const next = clampZoom(current * (event.deltaY < 0 ? 1.1 : 1 / 1.1))
      if (next === current) return
      const rect = element.getBoundingClientRect()
      anchor.current = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        left: element.scrollLeft,
        top: element.scrollTop,
        from: current
      }
      setZoom(next)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [setZoom])

  const endDrag = () => {
    if (drag.current?.moved) {
      suppressClick.current = true
      setTimeout(() => {
        suppressClick.current = false
      }, 0)
    }
    drag.current = null
    setPanning(false)
  }

  return (
    <div
      ref={ref}
      className={`board-viewport${panning ? ' panning' : ''}`}
      tabIndex={0}
      role="region"
      aria-label={t('board_label')}
      onPointerDown={(event) => {
        // Le tactile garde le défilement natif ; souris et stylet déplacent la surface.
        if (event.pointerType === 'touch' || (event.button !== 0 && event.button !== 1)) return
        const element = ref.current
        if (!element) return
        drag.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          left: element.scrollLeft,
          top: element.scrollTop,
          moved: false
        }
      }}
      onPointerMove={(event) => {
        const state = drag.current
        const element = ref.current
        if (!state || !element || state.id !== event.pointerId) return
        const dx = event.clientX - state.x
        const dy = event.clientY - state.y
        if (!state.moved) {
          if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return
          state.moved = true
          element.setPointerCapture(event.pointerId)
          setPanning(true)
        }
        element.scrollLeft = state.left - dx
        element.scrollTop = state.top - dy
      }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClickCapture={(event) => {
        // Un glisser ne doit pas valider le vainqueur sur lequel il s'est terminé.
        if (suppressClick.current) {
          suppressClick.current = false
          event.stopPropagation()
          event.preventDefault()
        }
      }}
    >
      {children}
    </div>
  )
}

interface ContestBoardProps {
  state: ContestState
  showPlayers: boolean
  zoom: number
  setZoom: (zoom: number) => void
}

/**
 * Tableau du concours (ContestFraming) : un tour par ligne, toutes ses parties côte à côte,
 * et le classement final en dessous une fois le concours terminé.
 */
export function ContestBoard({ state, showPlayers, zoom, setZoom }: ContestBoardProps) {
  const viewport = useRef<HTMLDivElement>(null)

  const recenter = () => {
    setZoom(1)
    viewport.current?.querySelector('.board-viewport')?.scrollTo({ left: 0, top: 0, behavior: 'smooth' })
  }

  return (
    <div className="board" ref={viewport}>
      <PanZoomViewport zoom={zoom} setZoom={setZoom}>
        <div className="board-canvas" style={{ zoom }}>
          {state.rounds.map((round) => {
            const done = round.parties.filter((party) => party.winner !== null).length
            return (
              <section key={round.number} className="round-row">
                <h2 className="round-label">
                  <span className="round-kicker">{t('turn_kicker')}</span> <span className="round-number">{round.number}</span>
                  <span className="round-progress">{t('round_progress', { done, total: round.parties.length })}</span>
                </h2>
                <div className="round-parties">
                  {round.parties.map((party, index) => (
                    <PartyCard key={party.id} state={state} party={party} number={index + 1} showPlayers={showPlayers} />
                  ))}
                  {round.bye !== null && (
                    <div className="bye-card">
                      <span className="badge warning" style={{ alignSelf: 'flex-start' }}>
                        {t('bye_label')}
                      </span>
                      <div className="bye-team">
                        <Num value={round.bye} size={38} />
                        <span>
                          {t('team', { id: round.bye })}
                          {showPlayers && (
                            <span className="party-team-players" style={{ display: 'block', fontWeight: 400 }}>
                              {state.teams.find((team) => team.id === round.bye)?.players.join(', ')}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="bye-result">{t('bye_result')}</div>
                    </div>
                  )}
                </div>
              </section>
            )
          })}
          {state.status === 'FINISH' && (
            <section className="final-ranking card">
              <h2 className="page-title">{t('final_ranking')}</h2>
              <RankingTable state={state} />
            </section>
          )}
        </div>
      </PanZoomViewport>
      <div className="board-hint alert-warning">
        <Icon icon={faUpDownLeftRight} />
        <span>{t('board_hint')}</span>
        <button type="button" className="btn outline-secondary" onClick={recenter}>
          <Icon icon={faCrosshairs} />
          {t('board_recenter')}
        </button>
      </div>
    </div>
  )
}
