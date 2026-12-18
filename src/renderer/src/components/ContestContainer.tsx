import { useState } from 'react'
import posthog from 'posthog-js'
import {
  faHandshake,
  faPlay,
  faFlask,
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
import { ContestBoard } from './ContestBoard'
import { useSimulation } from './Simulation'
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
  // Les noms des joueurs sont affichés par défaut.
  const [showPlayers, setShowPlayers] = useState(true)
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
      posthog.capture('contest_started', {
        contest_id: state.id,
        team_count: state.teams.length,
        had_rule_warnings: conditions.length > 0,
        formation: state.configuration.formation
      })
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
    if (kind) {
      posthog.capture('contest_print_opened', { contest_id: state.id, print_kind: kind })
      await window.pm.openPrintPreview(state.id, kind)
    }
  }

  const started = !isEditable(state.status)
  const simulate = useSimulation(state)

  return (
    <div className="contest-container">
      <nav className="navbar" aria-label={state.name}>
        {started ? (
          <div className="segmented" role="group" aria-label={t('view_switch')}>
            <button
              type="button"
              aria-pressed={panel === 'teams'}
              title={t('view_teams_title')}
              onClick={() => setPanel('teams')}
            >
              <Icon icon={faUsers} />
              {t('view_teams')}
            </button>
            <button
              type="button"
              aria-pressed={panel === 'board'}
              title={t('view_board_title')}
              onClick={() => setPanel('board')}
            >
              <Icon icon={faTableCellsLarge} />
              {t('view_board')}
            </button>
          </div>
        ) : (
          <button type="button" className="btn" disabled={state.status === 'WAITING'} onClick={() => void start()}>
            <Icon icon={faPlay} />
            {t('start_contest')}
          </button>
        )}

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

        {!started && (
          <>
            <span className="divider" aria-hidden="true" />
            <button
              type="button"
              className="tool"
              title={t('simulate_teams')}
              aria-label={t('simulate_teams')}
              onClick={simulate}
            >
              <Icon icon={faFlask} size={19} />
              <span className="tool-label">{t('simulate_short')}</span>
            </button>
          </>
        )}
      </nav>

      <div className="contest-body">
        {started && panel === 'board' ? (
          <ContestBoard
            state={state}
            showPlayers={showPlayers}
            setShowPlayers={setShowPlayers}
            zoom={zoom}
            setZoom={setZoom}
          />
        ) : (
          <TeamsManagerPage state={state} />
        )}
      </div>
    </div>
  )
}
