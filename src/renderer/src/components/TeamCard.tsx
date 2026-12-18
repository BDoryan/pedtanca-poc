import posthog from 'posthog-js'
import { faTrashCan } from '@fortawesome/free-solid-svg-icons'
import { isEditable, type ContestState, type Team } from '@engine/index'
import { t } from '@shared/i18n'
import { upsertContest } from '../lib/contests'
import { useDialogs } from '../lib/dialogs'
import { Icon, Num } from './ui'

interface TeamCardProps {
  state: ContestState
  team: Team
  selected?: boolean
  onSelect?: () => void
}

/** Une ligne de la liste des équipes : numéro, joueurs, et la corbeille tant que les inscriptions sont ouvertes. */
export function TeamCard({ state, team, selected = false, onSelect }: TeamCardProps) {
  const dialogs = useDialogs()
  const editable = isEditable(state.status)

  const remove = async () => {
    const confirmed = await dialogs.confirm('danger', t('delete_are_you_sure_title'), [
      t('team_delete_are_you_sure_message')
    ])
    if (!confirmed) return
    const file = dialogs.check(await window.pm.dispatch(state.id, { type: 'removeTeam', teamId: team.id }))
    if (file) {
      upsertContest(file)
      posthog.capture('team_removed', { contest_id: state.id })
    }
  }

  return (
    <div
      className={`team-row${onSelect ? ' selectable' : ''}${selected ? ' selected' : ''}`}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-pressed={onSelect ? selected : undefined}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (onSelect && (event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) {
          event.preventDefault()
          onSelect()
        }
      }}
    >
      <Num value={team.id} size={36} />
      <div className="team-row-body">
        <div className="name">{t('team', { id: team.id })}</div>
        <div className="players">{team.players.join(', ')}</div>
      </div>
      {editable && (
        <button
          type="button"
          className="icon-btn delete"
          title={t('delete')}
          aria-label={`${t('delete')} ${t('team', { id: team.id })}`}
          onClick={(event) => {
            event.stopPropagation()
            void remove()
          }}
        >
          <Icon icon={faTrashCan} />
        </button>
      )}
    </div>
  )
}
