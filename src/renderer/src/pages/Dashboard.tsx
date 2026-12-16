import { useEffect, useRef, useState } from 'react'
import { replay, type ContestFile } from '@engine/index'
import { CHANGELOG } from '@shared/changelog'
import { t } from '@shared/i18n'
import { ContestContainer } from '../components/ContestContainer'
import { ContestForm } from '../components/ContestForm'
import { useContest, useContests, upsertContest } from '../lib/contests'
import { useDialogs } from '../lib/dialogs'
import { statusLabel } from '../lib/format'
import { ICONS } from '../lib/icons'
import { SettingsPage } from './SettingsPage'

type View = { kind: 'empty' } | { kind: 'form'; key: number } | { kind: 'contest'; id: string } | { kind: 'settings' }

/** Carte d'un concours dans la barre latérale (ContestComponent). */
function ContestCard({ file, active, onOpen, onDeleted }: { file: ContestFile; active: boolean; onOpen: () => void; onDeleted: () => void }) {
  const dialogs = useDialogs()
  const status = replay(file).status

  const remove = async () => {
    const confirmed = await dialogs.confirm('danger', t('delete_are_you_sure_title'), [
      t('contest_delete_are_you_sure_message')
    ])
    if (!confirmed) return
    const result = await window.pm.deleteContest(file.id)
    if (dialogs.check(result) !== undefined) onDeleted()
  }

  const exportContest = async () => {
    const path = dialogs.check(await window.pm.exportContest(file.id))
    if (path) {
      void dialogs.message('success', t('contest_export_success_title'), [t('contest_export_success_message', { path })])
    }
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
        {file.name.toUpperCase()}
      </div>
      <div className="subtitle">{statusLabel(status)}</div>
      <button
        type="button"
        className="icon-button export"
        title={t('export')}
        aria-label={`${t('export')} ${file.name}`}
        onClick={(event) => {
          event.stopPropagation()
          void exportContest()
        }}
      >
        <img src={ICONS.export} alt="" />
      </button>
      <button
        type="button"
        className="icon-button delete"
        title={t('delete')}
        aria-label={`${t('delete')} ${file.name}`}
        onClick={(event) => {
          event.stopPropagation()
          void remove()
        }}
      >
        <img src={ICONS.trash} alt="" />
      </button>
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

  // Au démarrage : erreurs de chargement, puis journal de bord une fois par version.
  useEffect(() => {
    if (!loaded || startupDone.current) return
    startupDone.current = true
    void (async () => {
      for (const error of loadErrors) {
        await dialogs.message('danger', t('contest_load_exception_title', { file_name: error.fileName }), [
          t('contest_load_exception_message')
        ])
      }
      const [info, settings] = await Promise.all([window.pm.appInfo(), window.pm.getSettings()])
      if (settings.lastSeenVersion !== info.version) {
        const entry = CHANGELOG.find((candidate) => candidate.version === info.version) ?? CHANGELOG[0]
        if (entry) {
          await dialogs.message('primary', t('settings_changelogs_dialog_title'), entry.changes.map((change) => `• ${change}`))
        }
        await window.pm.saveSettings({ ...settings, lastSeenVersion: info.version })
      }
    })()
  }, [loaded, loadErrors, dialogs])

  // Si le concours ouvert disparaît (supprimé), on revient à l'assistant de création.
  useEffect(() => {
    if (loaded && view.kind === 'contest' && !contests.some((contest) => contest.id === view.id)) {
      setView({ kind: 'form', key: Date.now() })
    }
  }, [contests, loaded, view])

  const importContest = async () => {
    const file = dialogs.check(await window.pm.importContest(), t('contest_import_exception_title'))
    if (file) {
      upsertContest(file)
      setView({ kind: 'contest', id: file.id })
    }
  }

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <img className="logo" src={ICONS.logo} alt="PetanqueManager" />
        <button type="button" className="pm-button success big" onClick={() => setView({ kind: 'form', key: Date.now() })}>
          {t('create_contest')}
        </button>
        <div className="sidebar-icons">
          <button type="button" className="icon-button" title={t('import')} aria-label={t('import')} onClick={() => void importContest()}>
            <img src={ICONS.import} alt="" />
          </button>
          <button
            type="button"
            className="icon-button"
            title={t('settings')}
            aria-label={t('settings')}
            onClick={() => setView({ kind: 'settings' })}
          >
            <img src={ICONS.settings} alt="" />
          </button>
        </div>
        <div className="separator">
          <hr />
        </div>
        <div className="contest-list scroll">
          {contests.map((file) => (
            <ContestCard
              key={file.id}
              file={file}
              active={view.kind === 'contest' && view.id === file.id}
              onOpen={() => setView({ kind: 'contest', id: file.id })}
              onDeleted={() => setView({ kind: 'form', key: Date.now() })}
            />
          ))}
        </div>
      </aside>

      <main className="dashboard-content">
        {view.kind === 'form' && (
          <ContestForm key={view.key} onCreated={(file) => setView({ kind: 'contest', id: file.id })} />
        )}
        {view.kind === 'contest' && <OpenContest id={view.id} />}
        {view.kind === 'settings' && <SettingsPage />}
      </main>
    </div>
  )
}
