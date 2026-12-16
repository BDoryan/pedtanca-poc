import type { ContestState, Party } from '@engine/index'
import { t } from '@shared/i18n'
import { sideOf } from '../lib/format'
import { PartyBox } from './PartyBox'
import { RankingTable } from './RankingTable'

interface ContestBoardProps {
  state: ContestState
  showPlayers: boolean
  zoom: number
}

function BoardTeam({ state, party, teamId, showPlayers }: { state: ContestState; party: Party; teamId: number; showPlayers: boolean }) {
  const team = state.teams.find((candidate) => candidate.id === teamId)
  return (
    <div className={`board-team ${sideOf(party, teamId) ?? ''}`}>
      <div className="id">{teamId}</div>
      {showPlayers &&
        team?.players.map((player) => (
          <div key={player} className="player">
            {player}
          </div>
        ))}
    </div>
  )
}

/**
 * Tableau du concours (ContestFraming) : un bloc « Tour numéro N » par tour, avec ses parties.
 * Le classement s'affiche en dessous une fois le concours terminé.
 */
export function ContestBoard({ state, showPlayers, zoom }: ContestBoardProps) {
  return (
    <div className="scroll" style={{ height: '100%' }}>
      <div className="board" style={{ zoom }}>
        {state.rounds.map((round) => (
          <section key={round.number}>
            <h2 className="round-title">{t('turn', { round: round.number })}</h2>
            <div className="framing">
              {round.parties.map((party) => (
                <div key={party.id} className="party">
                  <PartyBox state={state} party={party} />
                  {showPlayers && (
                    <div className="party-teams">
                      <BoardTeam state={state} party={party} teamId={party.teamA} showPlayers />
                      <BoardTeam state={state} party={party} teamId={party.teamB} showPlayers />
                    </div>
                  )}
                </div>
              ))}
              {round.bye !== null && (
                <div className="bye-box">
                  <div className="id">{round.bye}</div>
                  <div>{t('bye')}</div>
                  {showPlayers && (
                    <div>{state.teams.find((team) => team.id === round.bye)?.players.join(', ')}</div>
                  )}
                </div>
              )}
            </div>
          </section>
        ))}
        {state.status === 'FINISH' && <RankingTable state={state} />}
      </div>
    </div>
  )
}
