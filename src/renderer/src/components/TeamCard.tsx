import { isEditable, type ContestState, type Team } from '@engine/index'
import { t } from '@shared/i18n'
import { upsertContest } from '../lib/contests'
import { useDialogs } from '../lib/dialogs'
import { ICONS } from '../lib/icons'

interface TeamCardProps {
  state: ContestState
  team: Team
  selected?: boolean
  onSelect?: () => void
}

/** Carte d'équipe (TeamComponent) : numéro, joueurs et corbeille tant que les inscriptions sont ouvertes. */
export function TeamCard({ state, team, selected = false, onSelect }: TeamCardProps) {
  const dialogs = useDialogs()
  const editable = isEditable(state.status)

  const remove = async () => {
    const confirmed = await dialogs.confirm('danger', t('delete_are_you_sure_title'), [
      t('team_delete_are_you_sure_message')
    ])
    if (!confirmed) return
    const file = dialogs.check(await window.pm.dispatch(state.id, { type: 'removeTeam', teamId: team.id }))
    if (file) upsertContest(file)
  }

  return (
    <div
      className={`team-pane${selected ? ' selected' : ''}`}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (onSelect && (event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) {
          event.preventDefault()
          onSelect()
        }
      }}
    >
      <div className="name">{t('team', { id: team.id })}</div>
      {team.players.map((player) => (
        <div key={player} className="player">
          {player}
        </div>
      ))}
      {editable && (
        <button
          type="button"
          className="icon-button delete"
          title={t('delete')}
          aria-label={`${t('delete')} ${t('team', { id: team.id })}`}
          onClick={(event) => {
            event.stopPropagation()
            void remove()
          }}
        >
          <img src={ICONS.trash} alt="" />
        </button>
      )}
    </div>
  )
}
