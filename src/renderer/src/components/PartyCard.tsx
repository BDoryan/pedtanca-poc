import { newSeed, WINNER_POINTS, type ContestState, type Party } from '@engine/index'
import { faHandPointer, faTrophy } from '@fortawesome/free-solid-svg-icons'
import { t } from '@shared/i18n'
import { upsertContest } from '../lib/contests'
import { DialogFrame, useDialogs } from '../lib/dialogs'
import { playersOf, sideOf } from '../lib/format'
import { Icon, Num } from './ui'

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
    const scores = Array.from({ length: WINNER_POINTS }, (_, score) => score)
    dialogs.open((close) => (
      <DialogFrame
        type="primary"
        title={t('are_you_sure_to_win_title')}
        messages={[
          t('are_you_sure_to_win_message', { team_id: winner, team_players: playersOf(state, winner) }),
          t('please_set_loser_score')
        ]}
        buttons={[
          ...scores.map((score) => ({ label: String(score), style: 'score' as const })),
          { label: t('cancel'), style: 'flat' as const }
        ]}
        onDismiss={close}
        onButton={async (index) => {
          close()
          if (index >= scores.length) return
          const result = await window.pm.dispatch(state.id, {
            type: 'setResult',
            partyId: party.id,
            winner,
            loserScore: index,
            seed: newSeed()
          })
          const file = dialogs.check(result)
          if (file) upsertContest(file)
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
      {playable && (
        <footer className="party-hint">
          <Icon icon={faHandPointer} />
          {t('click_winner_hint')}
        </footer>
      )}
    </article>
  )
}
