import { faChevronRight, faDisplay, faPlay, faPlus, faTrophy } from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { isRoundComplete, LABELS, partiesInProgress, replay, teamRanking, type ContestFile, type ContestState } from '@engine/index'
import { t } from '@shared/i18n'
import { Icon, StatusBadge } from '../components/ui'
import { track } from '../lib/analytics'

const RECENT_CONTESTS = 6

interface WelcomeProps {
  contests: ContestFile[]
  onCreate: () => void
  onOpen: (contestId: string) => void
}

/** Où en est un concours, en une phrase. */
function progressOf(state: ContestState): { text: string; icon?: IconDefinition } {
  if (state.status === 'FINISH') {
    const first = teamRanking(state)[0]
    return first
      ? { text: t('welcome_progress_winner', { team: t('team', { id: first.team.id }) }), icon: faTrophy }
      : { text: '' }
  }
  const round = state.rounds.at(-1)
  if (state.status === 'START' && round && isRoundComplete(state)) {
    return { text: t('welcome_progress_round_done', { turn: t('turn', { round: round.number }) }) }
  }
  if (state.status === 'START' && round) {
    return {
      text: t('welcome_progress_round', { turn: t('turn', { round: round.number }), count: partiesInProgress(state).length })
    }
  }
  return { text: t('welcome_progress_registration') }
}

function ActionTile({
  icon,
  title,
  caption,
  primary = false,
  onClick
}: {
  icon: IconDefinition
  title: string
  caption: string
  primary?: boolean
  onClick: () => void
}) {
  return (
    <button type="button" className={`action-tile${primary ? ' primary' : ''}`} onClick={onClick}>
      <span className="action-tile-icon">
        <Icon icon={icon} />
      </span>
      <span className="action-tile-text">
        <span className="action-tile-title">{title}</span>
        <span className="action-tile-caption">{caption}</span>
      </span>
      <Icon icon={faChevronRight} />
    </button>
  )
}

/** Accueil : bienvenue et chiffres, choix rapides, puis les concours récents (ou le mode d'emploi). */
export function Welcome({ contests, onCreate, onOpen }: WelcomeProps) {
  const recent = [...contests]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((file) => ({ file, state: replay(file) }))
  const last = recent[0]
  const live = recent.find(({ state }) => state.status === 'START')
  const counters = [
    { label: t('stat_contests'), value: recent.length },
    { label: t('stat_teams'), value: recent.reduce((total, { state }) => total + state.teams.length, 0) },
    { label: t('stat_parties'), value: recent.reduce((total, { state }) => total + partiesInProgress(state).length, 0) }
  ]

  return (
    <div className="welcome scroll">
      <section className="welcome-hero">
        <div className="welcome-intro">
          <h1>{t('welcome_title')}</h1>
          <p>{t('welcome_message')}</p>
        </div>
        <div className="welcome-counters">
          {counters.map((counter) => (
            <div key={counter.label} className="welcome-counter">
              <span className="welcome-counter-value">{counter.value}</span>
              <span className="welcome-counter-label">{counter.label}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="welcome-body">
        <section>
          <h2 className="welcome-heading">{t('welcome_question')}</h2>
          <div className="action-tiles">
            <ActionTile icon={faPlus} title={t('create_contest')} caption={t('welcome_create_caption')} primary onClick={onCreate} />
            {last && (
              <ActionTile
                icon={faPlay}
                title={t('welcome_resume')}
                caption={t('welcome_resume_caption', { name: last.file.name })}
                onClick={() => onOpen(last.file.id)}
              />
            )}
            {live && (
              <ActionTile
                icon={faDisplay}
                title={t('welcome_public')}
                caption={t('welcome_public_caption', { name: live.file.name })}
                onClick={() => {
                  track('public_screen_opened', { contest_id: live.file.id, screen: 'parties' })
                  void window.pm.openPublicWindow(live.file.id, 'parties')
                }}
              />
            )}
          </div>
        </section>

        {recent.length > 0 ? (
          <section>
            <h2 className="welcome-heading">{t('welcome_contests')}</h2>
            <div className="contest-cards">
              {recent.slice(0, RECENT_CONTESTS).map(({ file, state }) => {
                const progress = progressOf(state)
                return (
                  <button key={file.id} type="button" className="contest-card" onClick={() => onOpen(file.id)}>
                    <span className="contest-card-name">{file.name}</span>
                    <span className="contest-card-meta">
                      <StatusBadge status={state.status} />
                      {t(LABELS.discipline[file.configuration.discipline][0])} ·{' '}
                      {t(LABELS.formation[file.configuration.formation][0])} ·{' '}
                      {t('contest_teams_count', { count: state.teams.length })}
                    </span>
                    <span className="contest-card-foot">
                      <span className="contest-card-progress">
                        {progress.icon && <Icon icon={progress.icon} />}
                        {progress.text}
                      </span>
                      <span className="contest-card-open">
                        {t('welcome_open')}
                        <Icon icon={faChevronRight} />
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        ) : (
          <section>
            <h2 className="welcome-heading">{t('welcome_how_title')}</h2>
            <ol className="how-steps">
              {['welcome_how_1', 'welcome_how_2', 'welcome_how_3'].map((key, index) => (
                <li key={key}>
                  <span className="how-number">{index + 1}</span>
                  <span>{t(key)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  )
}
