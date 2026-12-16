import { useState } from 'react'
import { canRedo, canUndo, checkStart, isEditable, newSeed, type ContestFile, type ContestState } from '@engine/index'
import type { PrintKind } from '@shared/api'
import { t } from '@shared/i18n'
import { upsertContest } from '../lib/contests'
import { useDialogs } from '../lib/dialogs'
import { ICONS } from '../lib/icons'
import { ContestBoard } from './ContestBoard'
import { TeamsManagerPage } from './TeamsManagerPage'

const ZOOM_STEP = 0.05
const ZOOM_MIN = 0.3
const ZOOM_MAX = 2

interface ContestContainerProps {
  file: ContestFile
  state: ContestState
}

/**
 * Écran d'un concours (ContestContainer) : barre d'outils de 60 px en haut, puis la gestion
 * des équipes ou le tableau du concours.
 */
export function ContestContainer({ file, state }: ContestContainerProps) {
  const dialogs = useDialogs()
  const [panel, setPanel] = useState<'teams' | 'board'>(isEditable(state.status) ? 'teams' : 'board')
  const [showPlayers, setShowPlayers] = useState(false)
  const [zoom, setZoom] = useState(1)

  const start = async () => {
    const responses = checkStart(state)
    const regulations = responses.filter((response) => response.type === 'REGULATION')
    if (regulations.length > 0) {
      await dialogs.message(
        'danger',
        t('rule_dialog_title_regulation'),
        regulations.map((rule) => t(rule.key, rule.params))
      )
      return
    }
    const conditions = responses.filter((response) => response.type === 'CONDITION')
    if (conditions.length > 0) {
      const choice = await dialogs.message(
        'warning',
        t('rule_dialog_title_condition'),
        conditions.map((rule) => t(rule.key, rule.params)),
        [{ label: t('continue'), style: 'success' }, { label: t('cancel'), style: 'error' }]
      )
      if (choice !== 0) return
    }
    const next = dialogs.check(await window.pm.dispatch(state.id, { type: 'start', seed: newSeed() }))
    if (next) {
      upsertContest(next)
      setPanel('board')
    }
  }

  const history = async (direction: 'undo' | 'redo') => {
    const next = dialogs.check(await (direction === 'undo' ? window.pm.undo(state.id) : window.pm.redo(state.id)))
    if (next) upsertContest(next)
  }

  const print = async () => {
    const kinds: PrintKind[] = ['ranking-players', 'confrontations', 'ranking-teams']
    const choice = await dialogs.message(
      'primary',
      t('print_dialog_title'),
      [t('print_dialog_message')],
      [
        { label: t('print_ranking_per_players'), style: 'info' },
        { label: t('print_confrontation'), style: 'info' },
        { label: t('print_ranking_per_teams'), style: 'info' },
        { label: t('print_ranking_cancel'), style: 'error' }
      ]
    )
    const kind = kinds[choice]
    if (kind) await window.pm.openPrintPreview(state.id, kind)
  }

  const started = !isEditable(state.status)

  return (
    <div className="contest-container">
      <nav className="navbar" aria-label={state.name}>
        <label className="pm-checkbox">
          <input type="checkbox" checked={showPlayers} onChange={(event) => setShowPlayers(event.target.checked)} />
          {t('show_username_players')}
        </label>

        {started ? (
          <button
            type="button"
            className="pm-button big square"
            onClick={() => setPanel(panel === 'board' ? 'teams' : 'board')}
          >
            {panel === 'board' ? t('hide_the_contest_table') : t('display_the_contest_table')}
          </button>
        ) : (
          <button
            type="button"
            className="pm-button success big"
            disabled={state.status === 'WAITING'}
            onClick={() => void start()}
          >
            {t('start_contest')}
          </button>
        )}

        <button
          type="button"
          className="icon-button"
          title={t('zoom_in')}
          aria-label={t('zoom_in')}
          disabled={zoom >= ZOOM_MAX}
          onClick={() => setZoom((value) => Math.min(ZOOM_MAX, Math.round((value + ZOOM_STEP) * 100) / 100))}
        >
          <img src={ICONS.more} alt="" />
        </button>
        <span className="zoom-label" title={t('navbar_zoom')}>
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          className="icon-button"
          title={t('zoom_out')}
          aria-label={t('zoom_out')}
          disabled={zoom <= ZOOM_MIN}
          onClick={() => setZoom((value) => Math.max(ZOOM_MIN, Math.round((value - ZOOM_STEP) * 100) / 100))}
        >
          <img src={ICONS.less} alt="" />
        </button>
        <button
          type="button"
          className="icon-button"
          title={t('undo')}
          aria-label={t('undo')}
          disabled={!canUndo(file)}
          onClick={() => void history('undo')}
        >
          <img src={ICONS.undo} alt="" />
        </button>
        <button
          type="button"
          className="icon-button"
          title={t('redo')}
          aria-label={t('redo')}
          disabled={!canRedo(file)}
          onClick={() => void history('redo')}
        >
          <img src={ICONS.redo} alt="" />
        </button>
        <button type="button" className="icon-button" title={t('print')} aria-label={t('print')} onClick={() => void print()}>
          <img src={ICONS.printing} alt="" />
        </button>
      </nav>

      <div className="contest-body">
        {started && panel === 'board' ? (
          <ContestBoard state={state} showPlayers={showPlayers} zoom={zoom} />
        ) : (
          <TeamsManagerPage state={state} />
        )}
      </div>
    </div>
  )
}
