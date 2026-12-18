import { useEffect, useRef, useState } from 'react'
import { faBars, faDownload, faFileImport, faHouse, faPlus, faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons'
import { replay, type ContestFile } from '@engine/index'
import { t } from '@shared/i18n'
import { ContestContainer } from '../components/ContestContainer'
import { ContestForm } from '../components/ContestForm'
import { FirstRunWelcome } from '../components/FirstRunWelcome'
import { analyticsAvailable, track, useConsent } from '../lib/analytics'
import { UpdatePanel } from '../components/UpdatePanel'
import { Icon } from '../components/ui'
import { upsertContest, useContest, useContests } from '../lib/contests'
import { useDialogs } from '../lib/dialogs'
import { IMAGES } from '../lib/icons'
import { describe, formationLabel, teamsLabel, Welcome } from './Welcome'

type View = { kind: 'empty' } | { kind: 'form'; key: number } | { kind: 'contest'; id: string }

/** Carte d'un concours dans la barre latérale : son nom, son état en un mot, sa formation, sa sauvegarde et sa corbeille. */
function ContestCard({ file, active, onOpen, onDeleted }: { file: ContestFile; active: boolean; onOpen: () => void; onDeleted: () => void }) {
  const dialogs = useDialogs()
  const state = replay(file)
  const info = describe({ state })

  const remove = async () => {
    const confirmed = await dialogs.confirm('danger', t('delete_are_you_sure_title'), [
      t('contest_delete_are_you_sure_message')
    ])
    if (!confirmed) return
    const result = await window.pm.deleteContest(file.id)
    if (dialogs.check(result) !== undefined) onDeleted()
  }

  return (
    <div className={`contest-pane${active ? ' active' : ''}`}>
      <button type="button" className="contest-pane-open" aria-current={active ? 'page' : undefined} onClick={onOpen}>
        <span className="title" title={`${file.name} · ${formationLabel(file)}`}>
          {file.name}
        </span>
        <span className="subtitle">
          <span className={`pane-tag ${info.tone}`}>{info.tag}</span>
          <span className="meta">{teamsLabel(state.teams.length)}</span>
        </span>
      </button>
      <div className="pane-actions">
        {window.pm.exportContest && (
          <button
            type="button"
            className="icon-btn"
            title={t('export_contest')}
            aria-label={t('contest_save_label', { name: file.name })}
            onClick={() => void window.pm.exportContest?.(file.id).then((result) => dialogs.check(result))}
          >
            <Icon icon={faDownload} />
          </button>
        )}
        <button
          type="button"
          className="icon-btn delete"
          title={t('delete')}
          aria-label={t('contest_delete_label', { name: file.name })}
          onClick={() => void remove()}
        >
          <Icon icon={faTrashCan} />
        </button>
      </div>
    </div>
  )
}

function OpenContest({ id }: { id: string }) {
  const { file, state } = useContest(id)
  if (!file || !state) return null
  return <ContestContainer key={id} file={file} state={state} />
}

/** Fenêtre principale (DashboardPage) : barre latérale de 300 px et zone de contenu. */
export function Dashboard() {
  const dialogs = useDialogs()
  const { contests, loaded, loadErrors } = useContests()
  const [view, setView] = useState<View>({ kind: 'empty' })
  const startupDone = useRef(false)

  // L'accord peut être donné pendant la première ouverture, après le montage du tableau de bord.
  const consent = useConsent()
  useEffect(() => {
    if (consent === 'granted') track('app_opened')
  }, [consent])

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

  // Écrans étroits : la barre latérale devient un menu, refermé dès qu'on a choisi où aller.
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => setMenuOpen(false), [view])

  const create = () => setView({ kind: 'form', key: Date.now() })

  // Version web : restauration d'une sauvegarde, ouverte aussitôt.
  const importContest = async () => {
    const file = dialogs.check((await window.pm.importContest?.()) ?? { ok: true, value: null }, t('import_failed_title'))
    if (!file) return
    upsertContest(file)
    setView({ kind: 'contest', id: file.id })
  }

  return (
    <div className={`dashboard${menuOpen ? ' menu-open' : ''}`}>
      <header className="mobile-bar">
        <button
          type="button"
          className="mobile-menu-button"
          aria-expanded={menuOpen}
          aria-controls="sidebar"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <Icon icon={menuOpen ? faXmark : faBars} size={22} />
          {t('menu')}
        </button>
        <button type="button" className="mobile-brand" onClick={() => setView({ kind: 'empty' })}>
          <img src={IMAGES.logo} alt="" />
          PedTanca
        </button>
      </header>
      <div className="sidebar-backdrop" aria-hidden="true" onClick={() => setMenuOpen(false)} />
      <aside id="sidebar" className="sidebar">
        <button type="button" className="brand" title={t('home')} onClick={() => setView({ kind: 'empty' })}>
          <img className="logo" src={IMAGES.logo} alt="PedTanca" />
        </button>
        <nav className="sidebar-actions">
          <button
            type="button"
            className={`sidebar-home${view.kind === 'empty' ? ' active' : ''}`}
            aria-current={view.kind === 'empty' ? 'page' : undefined}
            onClick={() => setView({ kind: 'empty' })}
          >
            <Icon icon={faHouse} />
            {t('home')}
          </button>
          <button type="button" className="btn block" onClick={create}>
            <Icon icon={faPlus} />
            {t('create_contest')}
          </button>
          {window.pm.importContest && (
            <button type="button" className="btn outline-light block" onClick={() => void importContest()}>
              <Icon icon={faFileImport} />
              {t('import_contest')}
            </button>
          )}
        </nav>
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
        <UpdatePanel />
      </aside>

      <main className="dashboard-content">
        {view.kind === 'empty' && (
          <Welcome contests={contests} onCreate={create} onOpen={(id) => setView({ kind: 'contest', id })} />
        )}
        {view.kind === 'form' && <ContestForm key={view.key} onCreated={(file) => setView({ kind: 'contest', id: file.id })} />}
        {view.kind === 'contest' && <OpenContest id={view.id} />}
      </main>
      <FirstRunWelcome askConsent={analyticsAvailable && consent === null} />
    </div>
  )
}
