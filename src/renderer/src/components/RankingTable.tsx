import { pointsDifference, teamRanking, type ContestState } from '@engine/index'
import { t } from '@shared/i18n'
import { formatDifference } from '../lib/format'

/** Classement des équipes (ContestRanking) : #, joueurs, victoires, défaites, différence de points. */
export function RankingTable({ state, big = false }: { state: ContestState; big?: boolean }) {
  const ranking = teamRanking(state)
  return (
    <table className={`ranking-table${big ? ' big' : ''}`}>
      <thead>
        <tr>
          <th>#</th>
          <th>{t('username')}</th>
          <th>{t('wins')}</th>
          <th>{t('loses')}</th>
          <th>{t('points')}</th>
        </tr>
      </thead>
      <tbody>
        {ranking.map((rank) => (
          <tr key={rank.team.id}>
            <td>{rank.position}</td>
            <td>
              {t('team', { id: rank.team.id })} — {rank.team.players.join(', ')}
            </td>
            <td>{rank.stats.wins}</td>
            <td>{rank.stats.losses}</td>
            <td>{formatDifference(pointsDifference(rank.stats))}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
