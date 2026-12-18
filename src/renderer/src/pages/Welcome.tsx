import { faChevronRight, faDisplay, faPlay, faPlus, faTrophy } from '@fortawesome/free-solid-svg-icons'
import { isRoundComplete, LABELS, partiesInProgress, replay, teamRanking, type ContestFile, type ContestState } from '@engine/index'
import { t } from '@shared/i18n'
import { Icon } from '../components/ui'
import { track } from '../lib/analytics'

const RECENT_CONTESTS = 8

interface WelcomeProps {
  contests: ContestFile[]
  onCreate: () => void
  onOpen: (contestId: string) => void
}

interface Entry {
  file: ContestFile
  state: ContestState
}

export function teamsLabel(count: number): string {
  return t(count > 1 ? 'welcome_teams_many' : 'welcome_teams_one', { count })
}

export function formationLabel(file: ContestFile): string {
  return t(LABELS.formation[file.configuration.formation][0])
}

/** Date en toutes lettres : « vendredi 18 décembre », ou « 18 décembre 2026 ». */
function longDate(date: Date, withYear = false): string {
  return date.toLocaleDateString('fr-FR', {
    weekday: withYear ? undefined : 'long',
    day: 'numeric',
    month: 'long',
    year: withYear ? 'numeric' : undefined
  })
}

/** Étiquette d'état en un mot, et la phrase qui dit où en est le concours. */
export function describe({ state }: Pick<Entry, 'state'>): { tag: string; tone: string; text: string; winner: boolean } {
  if (state.status === 'FINISH') {
    const first = teamRanking(state)[0]
    return {
      tag: t('welcome_tag_finished'),
      tone: 'finished',
      text: first ? t('welcome_progress_winner', { team: t('team', { id: first.team.id }) }) : '',
      winner: Boolean(first)
    }
  }
  const round = state.rounds.at(-1)
  if (state.status === 'START' && round) {
    const turn = t('turn', { round: round.number })
    return {
      tag: t('welcome_tag_live'),
      tone: 'live',
      text: isRoundComplete(state) ? t('welcome_row_round_done', { turn }) : t('welcome_row_round', { turn }),
      winner: false
    }
  }
  return {
    tag: t('welcome_tag_registration'),
    tone: 'registration',
    text: t('welcome_row_registration', { teams: teamsLabel(state.teams.length) }),
    winner: false
  }
}

/** Concours en cours : où il en est, et les deux gestes utiles, en grand. */
function LiveContest({ entry, onOpen }: { entry: Entry; onOpen: (id: string) => void }) {
  const { file, state } = entry
  const round = state.rounds.at(-1)
  const total = round?.parties.length ?? 0
  const done = total - partiesInProgress(state).length
  const complete = isRoundComplete(state)
  const turn = round ? t('turn', { round: round.number }) : ''
  const progress = complete ? t('welcome_live_round_done', { turn }) : t('welcome_live_round', { turn, done, total })

  return (
    <section className="live-contest" aria-label={t('welcome_live_label')}>
      <div className="live-contest-head">
        <span className="live-dot" aria-hidden="true" />
        {t('welcome_live_label')}
      </div>
      <h2 className="live-contest-name">{file.name}</h2>
      <p className="live-contest-meta">
        {formationLabel(file)} · {teamsLabel(state.teams.length)}
      </p>

      {round && (
        <div className="live-progress">
          <p className="live-progress-text">{progress}</p>
          <div
            className="live-progress-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            aria-label={progress}
          >
            <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
          </div>
        </div>
      )}

      <div className="live-contest-actions">
        <button type="button" className="btn lg" onClick={() => onOpen(file.id)}>
          <Icon icon={faPlay} />
          {t('welcome_continue')}
        </button>
        <button
          type="button"
          className="btn lg outline-secondary"
          title={t('welcome_show_public_hint')}
          onClick={() => {
            track('public_screen_opened', { kind: 'parties' })
            void window.pm.openPublicWindow(file.id, 'parties')
          }}
        >
          <Icon icon={faDisplay} />
          {t('welcome_show_public')}
        </button>
      </div>
    </section>
  )
}

/**
 * Accueil, pensé pour des personnes peu habituées à l'informatique : une salutation, un seul gros
 * bouton pour commencer, le concours en cours mis en avant, puis la liste des concours en phrases simples.
 */
export function Welcome({ contests, onCreate, onOpen }: WelcomeProps) {
  const entries: Entry[] = [...contests]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((file) => ({ file, state: replay(file) }))
  const live = entries.filter(({ state }) => state.status === 'START')

  return (
    <div className="welcome scroll">
      <section className="welcome-hero">
        <div className="welcome-intro">
          <p className="welcome-date">{longDate(new Date())}</p>
          <h1>{t('welcome_hello')}</h1>
          <p>{t(entries.length ? 'welcome_today_question' : 'welcome_message')}</p>
        </div>
        <button type="button" className="btn lg welcome-create" onClick={onCreate}>
          <Icon icon={faPlus} />
          {t('welcome_create_new')}
        </button>
      </section>

      <div className="welcome-body">
        {live.map((entry) => (
          <LiveContest key={entry.file.id} entry={entry} onOpen={onOpen} />
        ))}

        {entries.length > 0 ? (
          <section>
            <h2 className="welcome-heading">{t('welcome_contests')}</h2>
            <p className="welcome-hint">{t('welcome_list_hint')}</p>
            <ul className="contest-rows">
              {entries.slice(0, RECENT_CONTESTS).map((entry) => {
                const { file, state } = entry
                const info = describe(entry)
                return (
                  <li key={file.id}>
                    <button type="button" className="contest-row" onClick={() => onOpen(file.id)}>
                      <span className={`contest-row-tag ${info.tone}`}>{info.tag}</span>
                      <span className="contest-row-main">
                        <span className="contest-row-name">{file.name}</span>
                        <span className="contest-row-progress">
                          {info.winner && <Icon icon={faTrophy} />}
                          {info.text}
                        </span>
                        <span className="contest-row-meta">
                          {formationLabel(file)} · {teamsLabel(state.teams.length)} ·{' '}
                          {t('welcome_created_on', { date: longDate(new Date(file.createdAt), true) })}
                        </span>
                      </span>
                      <span className="contest-row-open">
                        {t('welcome_open')}
                        <Icon icon={faChevronRight} />
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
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
