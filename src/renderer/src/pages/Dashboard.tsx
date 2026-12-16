import { useEffect, useRef, useState } from 'react'
import { faPlus, faTrashCan } from '@fortawesome/free-solid-svg-icons'
import { LABELS, replay, type ContestFile } from '@engine/index'
import { t } from '@shared/i18n'
import { ContestContainer } from '../components/ContestContainer'
import { ContestForm } from '../components/ContestForm'
import { Icon } from '../components/ui'
import { useContest, useContests } from '../lib/contests'
import { useDialogs } from '../lib/dialogs'
import { statusLabel } from '../lib/format'
import { IMAGES } from '../lib/icons'

type View = { kind: 'empty' } | { kind: 'form'; key: number } | { kind: 'contest'; id: string }

/** Carte d'un concours dans la barre latérale (ContestComponent), avec sa corbeille. */
function ContestCard({ file, active, onOpen, onDeleted }: { file: ContestFile; active: boolean; onOpen: () => void; onDeleted: () => void }) {
  const dialogs = useDialogs()
  const state = replay(file)

  const remove = async () => {
    const confirmed = await dialogs.confirm('danger', t('delete_are_you_sure_title'), [
      t('contest_delete_are_you_sure_message')
    ])
    if (!confirmed) return
    const result = await window.pm.deleteContest(file.id)
    if (dialogs.check(result) !== undefined) onDeleted()
  }

  return (
    <div
      className={`contest-pane${active ? ' active' : ''}`}
      role="button"
      tabIndex={0}
      aria-current={active ? 'page' : undefined}
      onClick={onOpen}
      onKeyDown={(event) => {
        if ((event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) {
          event.preventDefault()
          onOpen()
        }
      }}
    >
      <div className="title" title={file.name}>
        {file.name}
      </div>
      <div className="subtitle">
        <span className={`status-dot ${state.status}`} aria-hidden="true" />
        {statusLabel(state.status)}
      </div>
      <div className="meta">
        {t(LABELS.formation[file.configuration.formation][0])} · {t('contest_teams_count', { count: state.teams.length })}
      </div>
      <button
        type="button"
        className="icon-btn delete"
        title={t('delete')}
        aria-label={`${t('delete')} ${file.name}`}
        onClick={(event) => {
          event.stopPropagation()
          void remove()
        }}
      >
        <Icon icon={faTrashCan} />
      </button>
    </div>
  )
}

function OpenContest({ id }: { id: string }) {
  const { file, state } = useContest(id)
  if (!file || !state) return null
  return <ContestContainer key={id} file={file} state={state} />
}

/** Accueil affiché au démarrage : bandeau photo voilé de brun et compteurs. */
function Welcome({ contests, onCreate }: { contests: ContestFile[]; onCreate: () => void }) {
  const states = contests.map((file) => replay(file))
  const counters = [
    { label: t('stat_contests'), value: contests.length },
    { label: t('stat_teams'), value: states.reduce((total, state) => total + state.teams.length, 0) },
    {
      label: t('stat_parties'),
      value: states.reduce(
        (total, state) => total + state.rounds.reduce((count, round) => count + round.parties.length, 0),
        0
      )
    }
  ]
  return (
    <section className="hero" style={{ backgroundImage: `url(${IMAGES.background})` }}>
      <img className="hero-logo" src={IMAGES.logo} alt="" />
      <h1>{t('welcome_title')}</h1>
      <p className="lead">{t('welcome_message')}</p>
      <button type="button" className="btn lg" onClick={onCreate}>
        <Icon icon={faPlus} />
        {t('create_contest')}
      </button>
      <div className="counters">
        {counters.map((counter) => (
          <div key={counter.label} className="counter">
            <span className="counter-label">{counter.label}</span>
            <span className="counter-value">{counter.value}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

/** Fenêtre principale (DashboardPage) : barre latérale de 300 px et zone de contenu. */
export function Dashboard() {
  const dialogs = useDialogs()
  const { contests, loaded, loadErrors } = useContests()
  const [view, setView] = useState<View>({ kind: 'empty' })
  const startupDone = useRef(false)

  // Au démarrage : signale les fichiers de concours illisibles.
  useEffect(() => {
    if (!loaded || startupDone.current) return
    startupDone.current = true
    void (async () => {
      for (const error of loadErrors) {
        await dialogs.message('danger', t('contest_load_exception_title', { file_name: error.fileName }), [
          t('contest_load_exception_message')
        ])
      }
    })()
  }, [loaded, loadErrors, dialogs])

  // Si le concours ouvert disparaît (supprimé), on revient à l'assistant de création.
  useEffect(() => {
    if (loaded && view.kind === 'contest' && !contests.some((contest) => contest.id === view.id)) {
      setView({ kind: 'form', key: Date.now() })
    }
  }, [contests, loaded, view])

  const create = () => setView({ kind: 'form', key: Date.now() })

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="brand">
          <img className="logo" src={IMAGES.logo} alt="" />
          <span className="wordmark">PetanqueManager</span>
        </div>
        <div className="sidebar-actions">
          <button type="button" className="btn lg block" onClick={create}>
            <Icon icon={faPlus} />
            {t('create_contest')}
          </button>
        </div>
        <h2 className="section-title">{t('my_contests')}</h2>
        <div className="contest-list scroll">
          {contests.map((file) => (
            <ContestCard
              key={file.id}
              file={file}
              active={view.kind === 'contest' && view.id === file.id}
              onOpen={() => setView({ kind: 'contest', id: file.id })}
              onDeleted={create}
            />
          ))}
          {loaded && contests.length === 0 && <p className="empty-list">{t('no_contests')}</p>}
        </div>
      </aside>

      <main className="dashboard-content">
        {view.kind === 'empty' && <Welcome contests={contests} onCreate={create} />}
        {view.kind === 'form' && <ContestForm key={view.key} onCreated={(file) => setView({ kind: 'contest', id: file.id })} />}
        {view.kind === 'contest' && <OpenContest id={view.id} />}
      </main>
    </div>
  )
}
