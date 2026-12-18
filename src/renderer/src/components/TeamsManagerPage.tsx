import { useEffect, useMemo, useRef, useState } from 'react'
import {
  faCircleInfo,
  faDisplay,
  faFlagCheckered,
  faFlask,
  faHandPointer,
  faListOl,
  faMagnifyingGlass,
  faUserPlus,
  faXmark
} from '@fortawesome/free-solid-svg-icons'
import {
  canFinish,
  currentPartyOf,
  isRoundComplete,
  displayedTeams,
  FORMATION_SIZE,
  isEditable,
  LABELS,
  MAX_SIMULATED_TEAMS,
  MINIMUM_TEAMS,
  newSeed,
  partiesInProgress,
  playerCount,
  replay,
  type ContestState
} from '@engine/index'
import { t } from '@shared/i18n'
import { upsertContest } from '../lib/contests'
import { DialogFrame, useDialogs } from '../lib/dialogs'
import { PartyCard } from './PartyCard'
import { NextRoundPanel, useRoundActions } from './RoundActions'
import { RankingTable } from './RankingTable'
import { TeamCard } from './TeamCard'
import { Icon, StatusBadge } from './ui'

/** Recherche sur le nom d'un joueur ou le numéro d'équipe. */
function matches(search: string, teamId: number, players: string[]): boolean {
  const query = search.trim().toLowerCase()
  if (query.length === 0) return true
  if (/^\d+$/.test(query) && Number(query) === teamId) return true
  return players.some((player) => player.toLowerCase().includes(query))
}

function SimulationDialog({ onSubmit, close }: { onSubmit: (count: number) => void; close: () => void }) {
  const [value, setValue] = useState('')
  const count = Number(value)
  const valid = Number.isInteger(count) && count >= 1 && count <= MAX_SIMULATED_TEAMS
  return (
    <DialogFrame
      type="warning"
      title={t('simulate_dialog_title')}
      messages={[t('simulate_dialog_message')]}
      buttons={[
        { label: t('cancel'), style: 'flat' },
        { label: t('continue'), style: 'success' }
      ]}
      onDismiss={close}
      onButton={(index) => {
        if (index === 1 && !valid) return
        close()
        if (index === 1) onSubmit(count)
      }}
    >
      <input
        className="form-control lg"
        type="number"
        min={1}
        max={MAX_SIMULATED_TEAMS}
        placeholder={t('simulate_textfield')}
        aria-label={t('simulate_textfield')}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && valid) {
            close()
            onSubmit(count)
          }
        }}
      />
    </DialogFrame>
  )
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="stat">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  )
}

/**
 * Gestion des équipes (TeamsManagerPage).
 * En haut : le concours et ses chiffres. À gauche : les équipes, avec la recherche.
 * À droite, selon l'avancement : l'inscription des équipes, les parties en cours, la partie d'une équipe
 * choisie dans la liste, ou le classement final.
 */
export function TeamsManagerPage({ state }: { state: ContestState }) {
  const dialogs = useDialogs()
  const editable = isEditable(state.status)
  const size = FORMATION_SIZE[state.configuration.formation]
  const lastRound = state.rounds.at(-1)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [players, setPlayers] = useState<string[]>(['', '', ''])
  const [selectedTeam, setSelectedTeam] = useState<number | null>(null)
  const firstField = useRef<HTMLInputElement>(null)

  // Recherche différée de 250 ms, comme dans l'ancienne version.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 250)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Une équipe retirée (suppression, annulation) ne reste pas sélectionnée.
  useEffect(() => {
    if (selectedTeam !== null && !state.teams.some((team) => team.id === selectedTeam)) setSelectedTeam(null)
  }, [state, selectedTeam])

  const teams = useMemo(
    () => displayedTeams(state).filter((team) => matches(search, team.id, team.players)),
    [state, search]
  )
  const inProgress = partiesInProgress(state)
  const selectedParty = selectedTeam !== null ? currentPartyOf(state, selectedTeam) : undefined
  const partyNumber = (partyId: string) => (lastRound?.parties.findIndex((party) => party.id === partyId) ?? 0) + 1
  const played = lastRound ? lastRound.parties.filter((party) => party.winner !== null).length : 0

  const addTeam = async () => {
    const entered = players.slice(0, size)
    if (entered.every((name) => name.trim().length === 0)) {
      void dialogs.message('danger', t('contest_add_team_error'), [t('complete_form')])
      return
    }
    const result = await window.pm.dispatch(state.id, { type: 'addTeam', players: entered })
    const file = dialogs.check(result, t('contest_add_team_error'))
    if (!file) return
    upsertContest(file)
    const id = replay(file).teams.at(-1)?.id ?? state.nextTeamId
    setPlayers(['', '', ''])
    await dialogs.message('success', t('contest_add_team_success_title'), [
      t('contest_add_team_success_message', {
        players: entered.filter((name) => name.trim()).map((name) => name.trim()).join(', '),
        id
      })
    ])
    firstField.current?.focus()
  }

  const simulate = () => {
    dialogs.open((close) => (
      <SimulationDialog
        close={close}
        onSubmit={async (count) => {
          const file = dialogs.check(await window.pm.dispatch(state.id, { type: 'simulate', count, seed: newSeed() }))
          if (file) upsertContest(file)
        }}
      />
    ))
  }

  const { finish } = useRoundActions(state)
  const remaining = inProgress.length

  const missingTeams = Math.max(0, MINIMUM_TEAMS - state.teams.length)

  return (
    <div className="teams-manager">
      <header className="contest-header">
        <div className="contest-heading">
          <h1 className="contest-title" title={state.name}>
            {state.name}
          </h1>
          <div className="contest-meta">
            <StatusBadge status={state.status} />
            <span>
              {t(LABELS.discipline[state.configuration.discipline][0])} ·{' '}
              {t(LABELS.formation[state.configuration.formation][0])}
            </span>
          </div>
        </div>
        <div className="stats">
          <Stat value={state.teams.length} label={t('stat_teams')} />
          <Stat value={playerCount(state)} label={t('stat_players')} />
          <Stat value={inProgress.length} label={t('stat_parties')} />
        </div>
      </header>

      <div className="teams-layout">
        <section className="teams-panel" aria-label={t('teams_title')}>
          <div className="panel-head">
            <label className="search-field">
              <Icon icon={faMagnifyingGlass} />
              <input
                type="search"
                placeholder={t('contest_container_search_field_prompt_text')}
                aria-label={t('contest_container_search_field_prompt_text')}
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </label>
          </div>
          <div className="team-list scroll">
            {teams.map((team) => (
              <TeamCard
                key={team.id}
                state={state}
                team={team}
                selected={team.id === selectedTeam}
                onSelect={editable ? undefined : () => setSelectedTeam(team.id === selectedTeam ? null : team.id)}
              />
            ))}
            {teams.length === 0 && (
              <p className="empty-state">{search.trim() ? t('no_team_found') : t('no_team_yet')}</p>
            )}
          </div>
        </section>

        <section className="main-panel scroll">
          {editable ? (
            <div className="panel-section narrow">
              <div className="section-head">
                <div>
                  <h2>{t('add_team_title')}</h2>
                  <p className="section-subtitle">
                    {t('add_team_formation', {
                      formation: t(LABELS.formation[state.configuration.formation][0]),
                      count: size
                    })}
                  </p>
                </div>
              </div>
              <form
                className="register-form"
                onSubmit={(event) => {
                  event.preventDefault()
                  void addTeam()
                }}
              >
                {Array.from({ length: size }, (_, index) => (
                  <div key={index} className="field">
                    <label className="form-label" htmlFor={`player-${index}`}>
                      {t('player_number', { number: index + 1 })}
                    </label>
                    <input
                      id={`player-${index}`}
                      ref={index === 0 ? firstField : undefined}
                      className="form-control lg"
                      maxLength={100}
                      autoComplete="off"
                      value={players[index] ?? ''}
                      onChange={(event) =>
                        setPlayers((current) => current.map((value, i) => (i === index ? event.target.value : value)))
                      }
                    />
                  </div>
                ))}
                <div className="register-actions">
                  <button type="submit" className="btn lg">
                    <Icon icon={faUserPlus} />
                    {t('contest_add_team')}
                  </button>
                  <span className="text-muted">{t('add_team_hint')}</span>
                </div>
              </form>

              <p className="note">
                <Icon icon={faCircleInfo} />
                {missingTeams > 0
                  ? t('start_hint_missing', { count: missingTeams, minimum: MINIMUM_TEAMS })
                  : t('start_hint_ready')}
              </p>

              <div className="aside-action">
                <div>
                  <h3>{t('simulate_title')}</h3>
                  <p className="text-muted">{t('simulate_hint')}</p>
                </div>
                <button type="button" className="btn outline-secondary" onClick={simulate}>
                  <Icon icon={faFlask} />
                  {t('simulate_teams')}
                </button>
              </div>
            </div>
          ) : (
            <div className="panel-section">
              <div className="action-bar">
                <span className="action-label">{t('public_screens')}</span>
                <button
                  type="button"
                  className="btn outline-secondary"
                  onClick={() => void window.pm.openPublicWindow(state.id, 'parties')}
                >
                  <Icon icon={faDisplay} />
                  {t('contest_show_parties_started')}
                </button>
                <button
                  type="button"
                  className="btn outline-secondary"
                  onClick={() => void window.pm.openPublicWindow(state.id, 'ranking')}
                >
                  <Icon icon={faListOl} />
                  {t('contest_show_ranking')}
                </button>
              </div>

              {selectedTeam !== null ? (
                <>
                  <div className="section-head">
                    <h2>{t('selected_team_party', { id: selectedTeam })}</h2>
                    <button type="button" className="btn outline-secondary" onClick={() => setSelectedTeam(null)}>
                      <Icon icon={faXmark} />
                      {t('show_all_parties')}
                    </button>
                  </div>
                  {selectedParty ? (
                    <>
                      <PartyCard state={state} party={selectedParty} number={partyNumber(selectedParty.id)} showPlayers inline />
                      <p className="note">
                        <Icon icon={faHandPointer} />
                        {t('click_winner_hint')}
                      </p>
                    </>
                  ) : (
                    <p className="empty-state">{t('team_no_party')}</p>
                  )}
                </>
              ) : state.status === 'START' ? (
                <>
                  <div className="section-head">
                    <h2>{t('stat_parties')}</h2>
                    {lastRound && (
                      <span className="text-muted">
                        {t('turn', { round: lastRound.number })} ·{' '}
                        {t('round_progress', { done: played, total: lastRound.parties.length })}
                      </span>
                    )}
                  </div>
                  {isRoundComplete(state) ? (
                    <NextRoundPanel state={state} />
                  ) : inProgress.length > 0 ? (
                    <>
                      <p className="note">
                        <Icon icon={faHandPointer} />
                        {t('click_winner_hint')}
                      </p>
                      <div className="party-list">
                        {inProgress.map((party) => (
                          <PartyCard key={party.id} state={state} party={party} number={partyNumber(party.id)} showPlayers inline />
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="empty-state">{t('no_parties_in_progress')}</p>
                  )}
                </>
              ) : (
                <>
                  <div className="section-head">
                    <h2>{t('final_ranking')}</h2>
                  </div>
                  <RankingTable state={state} />
                </>
              )}

              {state.status === 'START' && !isRoundComplete(state) && (
                <div className="aside-action">
                  <div>
                    <h3>{t('finish_title')}</h3>
                    <p className="text-muted">
                      {canFinish(state) ? t('finish_hint') : t('finish_blocked', { count: remaining })}
                    </p>
                  </div>
                  <button type="button" className="btn outline-danger" disabled={!canFinish(state)} onClick={() => void finish()}>
                    <Icon icon={faFlagCheckered} />
                    {t('stop_contest')}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
