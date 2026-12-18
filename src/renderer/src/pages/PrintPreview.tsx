import { useEffect } from 'react'
import { faFilePdf, faPrint, faXmark } from '@fortawesome/free-solid-svg-icons'
import { isWaitingForTerrain, partiesInProgress, playerRanking, pointsDifference, teamRanking, type ContestState } from '@engine/index'
import type { PrintKind } from '@shared/api'
import { t } from '@shared/i18n'
import { useContest } from '../lib/contests'
import { useDialogs } from '../lib/dialogs'
import { formatDifference, playersOf } from '../lib/format'
import { Icon } from '../components/ui'

/** En-tête commun des feuilles : nom du concours, puis ce que la feuille contient. */
function SheetHeader({ state, title, details }: { state: ContestState; title: string; details: string }) {
  return (
    <header className="sheet-header">
      <p className="sheet-contest">{state.name}</p>
      <h1>{title}</h1>
      <p className="sheet-details">{details}</p>
    </header>
  )
}

/**
 * Feuille des rencontres à afficher près des terrains : une partie par ligne, numéros d'équipe en grand,
 * joueurs en dessous ; puis un index « équipe → partie » pour que chacun se retrouve vite.
 */
function Confrontations({ state }: { state: ContestState }) {
  const round = state.rounds.at(-1)
  const numbers = new Map(round?.parties.map((party, index) => [party.id, index + 1]))
  const parties = partiesInProgress(state)
  const lookup = parties
    .flatMap((party) => [party.teamA, party.teamB].map((team) => ({ team, number: numbers.get(party.id) ?? 0 })))
    .sort((a, b) => a.team - b.team)
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <>
      <SheetHeader
        state={state}
        title={round ? t('turn', { round: round.number }) : t('print_confrontation')}
        details={t('print_confrontations_details', { count: parties.length, date })}
      />
      <ol className="sheet-parties">
        {parties.map((party) => (
          <li key={party.id} className="sheet-party">
            <span className="sheet-party-number">
              {t('party_number', { number: numbers.get(party.id) ?? 0 })}
              {party.terrain !== null && <strong className="sheet-terrain">{t('terrain', { number: party.terrain })}</strong>}
              {party.terrain === null && isWaitingForTerrain(party) && (
                <span className="sheet-terrain waiting">{t('print_terrain_waiting')}</span>
              )}
            </span>
            <SheetTeam state={state} team={party.teamA} />
            <span className="sheet-versus">{t('versus')}</span>
            <SheetTeam state={state} team={party.teamB} />
          </li>
        ))}
      </ol>
      {round?.bye != null && parties.length > 0 && (
        <p className="sheet-bye">
          <strong>{t('print_bye', { team: t('team', { id: round.bye }) })}</strong> {playersOf(state, round.bye)}
        </p>
      )}
      {lookup.length > 0 && (
        <section className="sheet-lookup">
          <h2>{t('print_find_team')}</h2>
          <ul>
            {lookup.map(({ team, number }) => (
              <li key={team}>
                <strong>n°{team}</strong> → {t('party_number', { number })}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function SheetTeam({ state, team }: { state: ContestState; team: number }) {
  return (
    <span className="sheet-team">
      <span className="sheet-team-id">{t('team', { id: team })}</span>
      <span className="sheet-team-players">{playersOf(state, team)}</span>
    </span>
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
      <SheetHeader
        state={state}
        title={t(byPlayers ? 'print_ranking_per_players' : 'print_ranking_per_teams')}
        details={t(byPlayers ? 'print_ranking_players_details' : 'print_ranking_teams_details', { count: rows.length })}
      />
      <table className="sheet-ranking">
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
