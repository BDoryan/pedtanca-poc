import posthog from 'posthog-js'
import { faCircleCheck, faFlagCheckered, faShuffle } from '@fortawesome/free-solid-svg-icons'
import { isRoundComplete, newSeed, type ContestState } from '@engine/index'
import { t } from '@shared/i18n'
import { upsertContest } from '../lib/contests'
import { useDialogs } from '../lib/dialogs'
import { Icon } from './ui'

/** Tirage du tour suivant et fin du concours, lancés par l'organisateur. */
export function useRoundActions(state: ContestState) {
  const dialogs = useDialogs()

  const drawNextRound = async () => {
    const file = dialogs.check(await window.pm.dispatch(state.id, { type: 'nextRound', seed: newSeed() }))
    if (file) {
      upsertContest(file)
      posthog.capture('next_round_drawn', { contest_id: state.id, round_number: state.rounds.length + 1 })
    }
  }

  const finish = async () => {
    const confirmed = await dialogs.confirm('danger', t('stop_are_you_sure_title'), [t('stop_are_you_sure_message')])
    if (!confirmed) return
    const file = dialogs.check(await window.pm.dispatch(state.id, { type: 'finish' }))
    if (file) {
      upsertContest(file)
      posthog.capture('contest_finished', {
        contest_id: state.id,
        round_count: state.rounds.length,
        team_count: state.teams.length
      })
    }
  }

  return { drawNextRound, finish }
}

/**
 * Tour terminé : rien n'est tiré d'avance. L'organisateur lance le tour suivant quand les équipes
 * sont prêtes, ou termine le concours avec autant de parties jouées pour chaque équipe.
 */
export function NextRoundPanel({ state }: { state: ContestState }) {
  const { drawNextRound, finish } = useRoundActions(state)
  const last = state.rounds.at(-1)
  if (!last || !isRoundComplete(state)) return null

  return (
    <section className="next-round card" aria-label={t('round_complete_title', { turn: t('turn', { round: last.number }) })}>
      <div className="next-round-text">
        <h3>
          <Icon icon={faCircleCheck} />
          {t('round_complete_title', { turn: t('turn', { round: last.number }) })}
        </h3>
        <p>{t('round_complete_message')}</p>
      </div>
      <div className="next-round-actions">
        <button type="button" className="btn" onClick={() => void drawNextRound()}>
          <Icon icon={faShuffle} />
          {t('draw_next_round', { round: last.number + 1 })}
        </button>
        <button type="button" className="btn outline-secondary" onClick={() => void finish()}>
          <Icon icon={faFlagCheckered} />
          {t('stop_contest')}
        </button>
      </div>
    </section>
  )
}
