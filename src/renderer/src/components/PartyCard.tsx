import { useState } from 'react'
import posthog from 'posthog-js'
import { newSeed, WINNER_POINTS, type ContestState, type Party } from '@engine/index'
import { faRotateLeft, faTrophy } from '@fortawesome/free-solid-svg-icons'
import { t } from '@shared/i18n'
import { upsertContest } from '../lib/contests'
import { DialogFrame, useDialogs } from '../lib/dialogs'
import { playersOf, sideOf } from '../lib/format'
import { Icon, Num } from './ui'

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
        <Num value={teamId} size={44} />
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
          if (file) {
            upsertContest(file)
            posthog.capture('match_result_recorded', {
              contest_id: state.id,
              round_number: state.rounds.length,
              loser_score: loserScore
            })
          }
        }}
      />
    ))
  }

  const row = (teamId: number, score: number | null) => {
    const side = sideOf(party, teamId)
    const players = playersOf(state, teamId)
    const content = (
      <>
        <Num value={teamId} size={38} />
        <span className="party-team-body">
          <span className="party-team-name">{t('team', { id: teamId })}</span>
          {showPlayers && players && <span className="party-team-players">{players}</span>}
        </span>
        {score !== null && (
          <span className="party-score">
            {side === 'winner' && <Icon icon={faTrophy} size={18} />}
            {score}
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

  if (inline) {
    return (
      <article className="party-row card" aria-label={label}>
        <span className="party-row-number">{t('party_number', { number })}</span>
        {row(party.teamA, party.pointsA)}
        <span className="party-versus">{t('versus')}</span>
        {row(party.teamB, party.pointsB)}
      </article>
    )
  }

  return (
    <article
      className="party-card card"
      aria-label={label}
    >
      <header className="party-head">
        <span>{t('party_number', { number })}</span>
        {party.winner === null ? (
          <span className="badge warning">{t('party_in_progress')}</span>
        ) : (
          <span className="badge success">{t('party_finished')}</span>
        )}
      </header>
      {row(party.teamA, party.pointsA)}
      <span className="party-versus">{t('versus')}</span>
      {row(party.teamB, party.pointsB)}
    </article>
  )
}
