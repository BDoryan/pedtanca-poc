import { pointsDifference, teamRanking, type ContestState } from '@engine/index'
import { t } from '@shared/i18n'
import { formatDifference } from '../lib/format'
import { Num } from './ui'

/** Classement des équipes (ContestRanking) : #, joueurs, victoires, défaites, différence de points. */
export function RankingTable({ state, big = false }: { state: ContestState; big?: boolean }) {
  const ranking = teamRanking(state)
  return (
    <table className={`ranking-table${big ? ' big' : ''}`}>
      <thead>
        <tr>
          <th className="position">#</th>
          <th className="name">{t('username')}</th>
          <th>{t('wins')}</th>
          <th>{t('loses')}</th>
          <th>{t('points')}</th>
        </tr>
      </thead>
      <tbody>
        {ranking.map((rank) => {
          const difference = pointsDifference(rank.stats)
          return (
            <tr key={rank.team.id}>
              <td className="position">
                <Num value={rank.position} size={big ? 54 : 34} />
                <span className="sr-only">{rank.position}</span>
              </td>
              <td className="name">
                <span className="team-name">{t('team', { id: rank.team.id })}</span>
                <span className="team-players"> — {rank.team.players.join(', ')}</span>
              </td>
              <td>{rank.stats.wins}</td>
              <td>{rank.stats.losses}</td>
              <td className={difference > 0 ? 'positive' : difference < 0 ? 'negative' : undefined}>
                {formatDifference(difference)}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
