import { useEffect, useState } from 'react'
import { isWaitingForTerrain, newSeed, partyMinutes, WINNER_POINTS, type ContestState, type Party } from '@engine/index'
import { faHourglassHalf, faLocationDot, faRotateLeft, faStopwatch, faTrophy } from '@fortawesome/free-solid-svg-icons'
import { t } from '@shared/i18n'
import { upsertContest } from '../lib/contests'
import { DialogFrame, useDialogs } from '../lib/dialogs'
import { formatMinutes, playersOf, sideOf } from '../lib/format'
import { Icon } from './ui'

interface ScoreDialogProps {
  state: ContestState
  party: Party
  winner: number
  close: () => void
  onScore: (loserScore: number) => void
}

/** Une équipe dans la saisie du score : gagnante (13) ou perdante (score en cours de choix). */
function ScoreSide({ state, teamId, winner, points }: { state: ContestState; teamId: number; winner: boolean; points: number | null }) {
  return (
    <div className={`score-side ${winner ? 'winner' : 'loser'}`}>
      <span className="score-side-label">
        {winner && <Icon icon={faTrophy} />}
        {t(winner ? 'score_winner' : 'score_loser')}
      </span>
      <div className="score-side-team">
        <div className="score-side-body">
          <div className="score-side-name">{t('team', { id: teamId })}</div>
          <div className="score-side-players">{playersOf(state, teamId)}</div>
        </div>
        <span className={`score-side-points${points === null ? ' pending' : ''}`}>{points ?? '?'}</span>
      </div>
    </div>
  )
}

/**
 * Saisie du résultat : les deux équipes face à face, la gagnante avec ses 13 points,
 * puis un clic sur le score de la perdante. Le score survolé s'affiche aussitôt en face.
 */
function ScoreDialog({ state, party, winner, close, onScore }: ScoreDialogProps) {
  const [preview, setPreview] = useState<number | null>(null)
  const loser = party.teamA === winner ? party.teamB : party.teamA
  const scores = Array.from({ length: WINNER_POINTS }, (_, score) => score)
  return (
    <DialogFrame
      type="primary"
      icon={faTrophy}
      title={t('score_dialog_title')}
      buttons={[{ label: t('cancel'), style: 'flat' }]}
      onButton={close}
      onDismiss={close}
      wide
    >
      <div className="score-summary">
        <ScoreSide state={state} teamId={winner} winner points={WINNER_POINTS} />
        <span className="score-versus">{t('versus')}</span>
        <ScoreSide state={state} teamId={loser} winner={false} points={preview} />
      </div>
      <p className="score-question">{t('score_question', { id: loser })}</p>
      <div
        className="score-grid"
        style={{ gridTemplateColumns: `repeat(${scores.length}, minmax(0, 1fr))` }}
        onMouseLeave={() => setPreview(null)}
      >
        {scores.map((score) => (
          <button
            key={score}
            type="button"
            className="score-button"
            onMouseEnter={() => setPreview(score)}
            onFocus={(event) => {
              if (event.currentTarget.matches(':focus-visible')) setPreview(score)
            }}
            onClick={() => {
              close()
              onScore(score)
            }}
          >
            {score}
          </button>
        ))}
      </div>
      <p className="score-note">
        <Icon icon={faRotateLeft} />
        {t('score_undo_note')}
      </p>
    </DialogFrame>
  )
}

interface PartyCardProps {
  state: ContestState
  party: Party
  number: number
  showPlayers: boolean
  /** Affichage en ligne (page des équipes) : « Partie N · équipe · contre · équipe ». */
  inline?: boolean
}

/**
 * Une partie : en carte sur le tableau (équipe A en haut, équipe B en bas), ou en ligne sur la page
 * des équipes. Tant que la partie est en cours, un clic sur une équipe la désigne gagnante et ouvre
 * la saisie du score du perdant, comme le clic sur un triangle de la case de l'ancienne version.
 */
export function PartyCard({ state, party, number, showPlayers, inline = false }: PartyCardProps) {
  const dialogs = useDialogs()
  const playable = state.status === 'START' && party.winner === null

  const chooseWinner = (winner: number) => {
    dialogs.open((close) => (
      <ScoreDialog
        state={state}
        party={party}
        winner={winner}
        close={close}
        onScore={async (loserScore) => {
          const result = await window.pm.dispatch(state.id, {
            type: 'setResult',
            partyId: party.id,
            winner,
            loserScore,
            seed: newSeed()
          })
          const file = dialogs.check(result)
          if (file) upsertContest(file)
        }}
      />
    ))
  }

  const finished = party.winner !== null

  /** Une équipe : son nom et ses joueurs à gauche, ses points à droite dans une case à part. */
  const row = (teamId: number, score: number | null) => {
    const side = sideOf(party, teamId)
    const players = playersOf(state, teamId)
    const content = (
      <>
        <span className="party-team-body">
          <span className="party-team-name">
            {side === 'winner' && <Icon icon={faTrophy} />}
            {t('team', { id: teamId })}
          </span>
          {showPlayers && players && <span className="party-team-players">{players}</span>}
        </span>
        {score !== null && (
          <span className="party-points">
            {score}
            <span className="sr-only"> {t('points')}</span>
          </span>
        )}
      </>
    )
    const className = `party-team${side ? ` ${side}` : ''}`
    return playable ? (
      <button type="button" className={className} onClick={() => chooseWinner(teamId)}>
        {content}
      </button>
    ) : (
      <div className={className}>{content}</div>
    )
  }

  const label = `${t('party_number', { number })} : ${t('team', { id: party.teamA })} ${t('versus')} ${t('team', { id: party.teamB })}`
  // « contre » seulement tant que la partie se joue : ensuite, la colonne des points sépare les équipes.
  const separator = finished ? null : <span className="party-versus">{t('versus')}</span>

  if (inline) {
    return (
      <article className={`party-row card${finished ? ' finished' : ''}`} aria-label={label}>
        <span className="party-row-number">
          {t('party_number', { number })}
          <TerrainBadge party={party} />
          <PartyTime party={party} compact />
        </span>
        {row(party.teamA, party.pointsA)}
        {separator ?? <span aria-hidden="true" />}
        {row(party.teamB, party.pointsB)}
      </article>
    )
  }

  return (
    <article className={`party-card card${finished ? ' finished' : ''}`} aria-label={label}>
      <header className="party-head">
        <span className="party-head-main">
          {t('party_number', { number })}
          <TerrainBadge party={party} />
        </span>
        <PartyTime party={party} />
      </header>
      {row(party.teamA, party.pointsA)}
      {separator}
      {row(party.teamB, party.pointsB)}
    </article>
  )
}

/** Terrain de la partie, ou « En attente » tant qu'aucun terrain n'est libre. */
function TerrainBadge({ party }: { party: Party }) {
  if (party.terrain !== null) {
    return (
      <span className="terrain-badge">
        <Icon icon={faLocationDot} />
        {t('terrain', { number: party.terrain })}
      </span>
    )
  }
  if (!isWaitingForTerrain(party)) return null
  return (
    <span className="terrain-badge waiting" title={t('terrain_waiting')}>
      <Icon icon={faHourglassHalf} />
      {t('terrain_waiting_short')}
    </span>
  )
}

/** Minutes écoulées, recalculées à chaque affichage et toutes les 30 secondes tant que la partie se joue. */
function useMinutes(party: Party): number | null {
  const running = party.winner === null && party.drawnAt !== null
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setTick((tick) => tick + 1), 30_000)
    return () => clearInterval(timer)
  }, [running])
  return partyMinutes(party, new Date())
}

/**
 * « En cours · 25 min » pendant la partie, « ⏱ 42 min » une fois terminée.
 * En version compacte (liste des parties en cours), seulement le chronomètre.
 */
function PartyTime({ party, compact = false }: { party: Party; compact?: boolean }) {
  const minutes = useMinutes(party)
  if (isWaitingForTerrain(party)) return null
  if (party.winner === null && !compact) {
    return (
      <span className="party-time running" title={minutes === null ? undefined : t('party_running_for', { duration: formatMinutes(minutes) })}>
        {t('party_in_progress')}
        {minutes !== null && ` · ${formatMinutes(minutes)}`}
      </span>
    )
  }
  if (minutes === null) return null
  const duration = formatMinutes(minutes)
  const label = t(party.winner === null ? 'party_running_for' : 'party_duration', { duration })
  return (
    <span className="party-time" title={label} aria-label={label}>
      <Icon icon={faStopwatch} />
      {duration}
    </span>
  )
}
