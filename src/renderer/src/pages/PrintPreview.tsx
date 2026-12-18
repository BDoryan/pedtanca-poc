import { useEffect } from 'react'
import { faFilePdf, faPrint, faXmark } from '@fortawesome/free-solid-svg-icons'
import { partiesInProgress, playerRanking, pointsDifference, teamRanking, type ContestState } from '@engine/index'
import type { PrintKind } from '@shared/api'
import { t } from '@shared/i18n'
import { useContest } from '../lib/contests'
import { useDialogs } from '../lib/dialogs'
import { formatDifference, playersOf } from '../lib/format'
import { Icon } from '../components/ui'

function Confrontations({ state }: { state: ContestState }) {
  const parties = partiesInProgress(state)
  return (
    <>
      <h1>{t('print_confrontations_header', { count: parties.length })}</h1>
      <table>
        <tbody>
          {parties.map((party) => (
            <ConfrontationRows key={party.id} state={state} teamA={party.teamA} teamB={party.teamB} />
          ))}
        </tbody>
      </table>
    </>
  )
}

function ConfrontationRows({ state, teamA, teamB }: { state: ContestState; teamA: number; teamB: number }) {
  return (
    <>
      <tr className="confrontation-row">
        <td>
          n°{teamA} - {playersOf(state, teamA)}
        </td>
        <td className="versus">{t('versus')}</td>
        <td>
          n°{teamB} - {playersOf(state, teamB)}
        </td>
      </tr>
      <tr className="spacer">
        <td colSpan={3} />
      </tr>
    </>
  )
}

function Ranking({ state, byPlayers }: { state: ContestState; byPlayers: boolean }) {
  const rows = byPlayers
    ? playerRanking(state).map((rank) => ({ key: `${rank.teamId}-${rank.player}`, position: rank.position, name: rank.player, stats: rank.stats }))
    : teamRanking(state).map((rank) => ({
        key: String(rank.team.id),
        position: rank.position,
        name: `n°${rank.team.id} - ${rank.team.players.join(', ')}`,
        stats: rank.stats
      }))
  return (
    <>
      <h1>{t(byPlayers ? 'print_ranking_players_header' : 'print_ranking_teams_header', { count: rows.length })}</h1>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>{t(byPlayers ? 'player_name' : 'player_names')}</th>
            <th>{t('wins')}</th>
            <th>{t('loses')}</th>
            <th>{t('points')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td>{row.position}</td>
              <td>{row.name}</td>
              <td>{row.stats.wins}</td>
              <td>{row.stats.losses}</td>
              <td>{formatDifference(pointsDifference(row.stats))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

const TITLES: Record<PrintKind, string> = {
  confrontations: 'print_confrontation',
  'ranking-teams': 'print_ranking_per_teams',
  'ranking-players': 'print_ranking_per_players'
}

/** Aperçu avant impression, avec impression directe ou enregistrement en PDF. */
export function PrintPreview({ contestId, kind }: { contestId: string; kind: PrintKind }) {
  const dialogs = useDialogs()
  const { state } = useContest(contestId)
  const title = state ? `${state.name} - ${t(TITLES[kind])}` : ''

  useEffect(() => {
    if (title) document.title = title
  }, [title])

  const savePdf = async () => {
    const path = dialogs.check(await window.pm.printToPdf(title))
    if (path) void dialogs.message('success', t('print_pdf_saved_title'), [t('print_pdf_saved_message', { path })])
  }

  return (
    <div className="print-preview">
      <div className="print-toolbar">
        <button type="button" className="btn" onClick={() => void window.pm.print()}>
          <Icon icon={faPrint} />
          {window.pm.platform === 'web' ? t('print_launch_web') : t('print_launch')}
        </button>
        {/* Version web : l'impression du navigateur propose aussi « Enregistrer en PDF ». */}
        {window.pm.platform === 'desktop' && (
          <button type="button" className="btn" onClick={() => void savePdf()}>
            <Icon icon={faFilePdf} />
            {t('print_save_pdf')}
          </button>
        )}
        <button type="button" className="btn outline-light" onClick={() => window.close()}>
          <Icon icon={faXmark} />
          {t('close')}
        </button>
      </div>
      <div className="print-sheet">
        {state && kind === 'confrontations' && <Confrontations state={state} />}
        {state && kind === 'ranking-teams' && <Ranking state={state} byPlayers={false} />}
        {state && kind === 'ranking-players' && <Ranking state={state} byPlayers />}
      </div>
    </div>
  )
}
