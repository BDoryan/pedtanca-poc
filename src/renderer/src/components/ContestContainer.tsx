import { useState } from 'react'
import {
  faHandshake,
  faMagnifyingGlassMinus,
  faMagnifyingGlassPlus,
  faPlay,
  faPrint,
  faRotateLeft,
  faRotateRight,
  faTableCellsLarge,
  faUser,
  faUsers
} from '@fortawesome/free-solid-svg-icons'
import { canRedo, canUndo, checkStart, isEditable, newSeed, type ContestFile, type ContestState } from '@engine/index'
import type { PrintKind } from '@shared/api'
import { t } from '@shared/i18n'
import { upsertContest } from '../lib/contests'
import { useDialogs } from '../lib/dialogs'
import { clampZoom, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from '../lib/zoom'
import { ContestBoard } from './ContestBoard'
import { TeamsManagerPage } from './TeamsManagerPage'
import { Icon } from './ui'

interface ContestContainerProps {
  file: ContestFile
  state: ContestState
}

/**
 * Écran d'un concours (ContestContainer) : barre d'outils sur une seule ligne, dans le même ordre que
 * l'ancienne version, puis la gestion des équipes ou le tableau des rencontres.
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
        [
          { label: t('cancel'), style: 'flat' },
          { label: t('continue'), style: 'success' }
        ]
      )
      if (choice !== 1) return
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
    const kinds: PrintKind[] = ['confrontations', 'ranking-teams', 'ranking-players']
    const choice = await dialogs.message(
      'primary',
      t('print_dialog_title'),
      [t('print_dialog_message')],
      [
        { label: t('print_choice_confrontations'), caption: t('print_choice_confrontations_caption'), icon: faHandshake, style: 'choice' },
        { label: t('print_choice_teams'), caption: t('print_choice_ranking_caption'), icon: faUsers, style: 'choice' },
        { label: t('print_choice_players'), caption: t('print_choice_ranking_caption'), icon: faUser, style: 'choice' },
        { label: t('cancel'), style: 'flat' }
      ]
    )
    const kind = kinds[choice]
    if (kind) await window.pm.openPrintPreview(state.id, kind)
  }

  const started = !isEditable(state.status)

  return (
    <div className="contest-container">
      <nav className="navbar" aria-label={state.name}>
        <label className="form-switch">
          <input
            type="checkbox"
            role="switch"
            checked={showPlayers}
            onChange={(event) => setShowPlayers(event.target.checked)}
          />
          {t('show_username_players')}
        </label>

        {started ? (
          <button type="button" className="btn" onClick={() => setPanel(panel === 'board' ? 'teams' : 'board')}>
            <Icon icon={panel === 'board' ? faUsers : faTableCellsLarge} />
            {panel === 'board' ? t('hide_the_contest_table') : t('display_the_contest_table')}
          </button>
        ) : (
          <button type="button" className="btn" disabled={state.status === 'WAITING'} onClick={() => void start()}>
            <Icon icon={faPlay} />
            {t('start_contest')}
          </button>
        )}

        <span className="divider" aria-hidden="true" />

        <div className="zoom-group" role="group" aria-label={t('navbar_zoom')}>
          <button
            type="button"
            className="tool"
            title={t('zoom_in')}
            aria-label={t('zoom_in')}
            disabled={zoom >= ZOOM_MAX}
            onClick={() => setZoom((value) => clampZoom(value + ZOOM_STEP))}
          >
            <Icon icon={faMagnifyingGlassPlus} size={19} />
          </button>
          <span className="zoom-label">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="tool"
            title={t('zoom_out')}
            aria-label={t('zoom_out')}
            disabled={zoom <= ZOOM_MIN}
            onClick={() => setZoom((value) => clampZoom(value - ZOOM_STEP))}
          >
            <Icon icon={faMagnifyingGlassMinus} size={19} />
          </button>
        </div>

        <span className="divider" aria-hidden="true" />

        <button
          type="button"
          className="tool"
          title={t('undo')}
          aria-label={t('undo')}
          disabled={!canUndo(file)}
          onClick={() => void history('undo')}
        >
          <Icon icon={faRotateLeft} size={19} />
          <span className="tool-label">{t('undo_short')}</span>
        </button>
        <button
          type="button"
          className="tool"
          title={t('redo')}
          aria-label={t('redo')}
          disabled={!canRedo(file)}
          onClick={() => void history('redo')}
        >
          <Icon icon={faRotateRight} size={19} />
          <span className="tool-label">{t('redo_short')}</span>
        </button>

        <span className="divider" aria-hidden="true" />

        <button type="button" className="tool" title={t('print')} aria-label={t('print')} onClick={() => void print()}>
          <Icon icon={faPrint} size={19} />
          <span className="tool-label">{t('print_short')}</span>
        </button>
      </nav>

      <div className="contest-body">
        {started && panel === 'board' ? (
          <ContestBoard state={state} showPlayers={showPlayers} zoom={zoom} setZoom={setZoom} />
        ) : (
          <TeamsManagerPage state={state} />
        )}
      </div>
    </div>
  )
}
