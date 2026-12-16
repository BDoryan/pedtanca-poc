import { newSeed, WINNER_POINTS, type ContestState, type Party } from '@engine/index'
import { t } from '@shared/i18n'
import { DialogFrame, useDialogs } from '../lib/dialogs'
import { playersOf, sideOf } from '../lib/format'
import { upsertContest } from '../lib/contests'

/**
 * Case d'une partie, coupée en diagonale : l'équipe A en haut à gauche, l'équipe B en bas à droite.
 * Gris tant que la partie n'est pas jouée, puis vert pour le gagnant et rouge pour le perdant.
 * Un clic sur une équipe d'une partie en cours ouvre la saisie du résultat.
 */
export function PartyBox({ state, party }: { state: ContestState; party: Party }) {
  const dialogs = useDialogs()
  const playable = state.status === 'START' && party.winner === null

  const chooseWinner = (winner: number) => {
    if (!playable) return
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
          { label: t('cancel'), style: 'error' as const }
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

  const side = (teamId: number) => sideOf(party, teamId) ?? ''
  const label = (teamId: number) => t('team', { id: teamId })

  return (
    <svg className="party-box" viewBox="0 0 80 50" role="group" aria-label={`${label(party.teamA)} ${t('versus')} ${label(party.teamB)}`}>
      <g
        className={playable ? 'clickable' : undefined}
        role={playable ? 'button' : undefined}
        tabIndex={playable ? 0 : undefined}
        aria-label={playable ? label(party.teamA) : undefined}
        onClick={() => chooseWinner(party.teamA)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') chooseWinner(party.teamA)
        }}
      >
        <polygon points="0,0 80,0 0,50" className={side(party.teamA)} />
        <text x="6" y="22">
          {party.teamA}
        </text>
      </g>
      <g
        className={playable ? 'clickable' : undefined}
        role={playable ? 'button' : undefined}
        tabIndex={playable ? 0 : undefined}
        aria-label={playable ? label(party.teamB) : undefined}
        onClick={() => chooseWinner(party.teamB)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') chooseWinner(party.teamB)
        }}
      >
        <polygon points="80,0 80,50 0,50" className={side(party.teamB)} />
        <text x="74" y="44" textAnchor="end">
          {party.teamB}
        </text>
      </g>
    </svg>
  )
}
