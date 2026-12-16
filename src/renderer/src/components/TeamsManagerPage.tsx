import { useEffect, useMemo, useRef, useState } from 'react'
import {
  faDisplay,
  faFlagCheckered,
  faFlask,
  faListOl,
  faMagnifyingGlass,
  faUserPlus
} from '@fortawesome/free-solid-svg-icons'
import {
  currentPartyOf,
  displayedTeams,
  FORMATION_SIZE,
  isEditable,
  LABELS,
  MAX_SIMULATED_TEAMS,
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
    <div className="stat card">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  )
}

/**
 * Gestion des équipes (TeamsManagerPage) : liste des équipes à gauche, recherche et actions en haut,
 * formulaire d'inscription au centre tant que le concours n'est pas lancé.
 */
export function TeamsManagerPage({ state }: { state: ContestState }) {
  const dialogs = useDialogs()
  const editable = isEditable(state.status)
  const size = FORMATION_SIZE[state.configuration.formation]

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

  const teams = useMemo(
    () => displayedTeams(state).filter((team) => matches(search, team.id, team.players)),
    [state, search]
  )
  const selectedParty = selectedTeam !== null ? currentPartyOf(state, selectedTeam) : undefined
  const selectedPartyNumber = selectedParty
    ? (state.rounds.at(-1)?.parties.findIndex((party) => party.id === selectedParty.id) ?? 0) + 1
    : 0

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

  const finish = async () => {
    const confirmed = await dialogs.confirm('danger', t('stop_are_you_sure_title'), [t('stop_are_you_sure_message')])
    if (!confirmed) return
    const file = dialogs.check(await window.pm.dispatch(state.id, { type: 'finish' }))
    if (file) upsertContest(file)
  }

  return (
    <div className="teams-manager">
      <header className="contest-header">
        <h1 className="contest-title page-title">{state.name}</h1>
        <StatusBadge status={state.status} />
      </header>

      <div className="team-list scroll">
        <div className="stats">
          <Stat value={playerCount(state)} label={t('stat_players')} />
          <Stat value={state.teams.length} label={t('stat_teams')} />
          <Stat value={partiesInProgress(state).length} label={t('stat_parties')} />
        </div>
        {teams.map((team) => (
          <TeamCard
            key={team.id}
            state={state}
            team={team}
            selected={team.id === selectedTeam}
            onSelect={() => setSelectedTeam(team.id === selectedTeam ? null : team.id)}
          />
        ))}
        {teams.length === 0 && search.trim() && <p className="empty-search">{t('no_team_found')}</p>}
      </div>

      <div className="center">
        <div className="search-pane">
          <div className="search-form">
            <input
              className="form-control"
              type="search"
              placeholder={t('contest_container_search_field_prompt_text')}
              aria-label={t('contest_container_search_field_prompt_text')}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
            <span className="search-button" aria-hidden="true">
              <Icon icon={faMagnifyingGlass} />
            </span>
          </div>
          {editable ? (
            <button type="button" className="btn warning" onClick={simulate}>
              <Icon icon={faFlask} />
              {t('simulate_teams')}
            </button>
          ) : (
            <>
              <button type="button" className="btn" onClick={() => void window.pm.openPublicWindow(state.id, 'parties')}>
                <Icon icon={faDisplay} />
                {t('contest_show_parties_started')}
              </button>
              <button type="button" className="btn secondary" onClick={() => void window.pm.openPublicWindow(state.id, 'ranking')}>
                <Icon icon={faListOl} />
                {t('contest_show_ranking')}
              </button>
            </>
          )}
          {state.status === 'START' && (
            <button type="button" className="btn danger" onClick={() => void finish()}>
              <Icon icon={faFlagCheckered} />
              {t('stop_contest')}
            </button>
          )}
        </div>

        {selectedParty ? (
          <div className="selected-party">
            <PartyCard state={state} party={selectedParty} number={selectedPartyNumber} showPlayers large />
            <div className="teams">
              {[selectedParty.teamA, selectedParty.teamB].map((id) => {
                const team = state.teams.find((candidate) => candidate.id === id)
                return team ? <TeamCard key={id} state={state} team={team} /> : null
              })}
            </div>
          </div>
        ) : (
          editable && (
            <div className="add-team">
              <form
                className="add-team-card card"
                onSubmit={(event) => {
                  event.preventDefault()
                  void addTeam()
                }}
              >
                <div className="card-header">
                  <h2>{t('add_team_title')}</h2>
                  <p>
                    {t('add_team_formation', {
                      formation: t(LABELS.formation[state.configuration.formation][0]),
                      count: size
                    })}
                  </p>
                </div>
                <div className="card-body">
                {Array.from({ length: size }, (_, index) => (
                  <div key={index} className="field">
                    <label className="form-label" htmlFor={`player-${index}`}>{t('player_number', { number: index + 1 })}</label>
                    <input
                      id={`player-${index}`}
                      ref={index === 0 ? firstField : undefined}
                      className="form-control"
                      maxLength={100}
                      autoComplete="off"
                      value={players[index] ?? ''}
                      onChange={(event) =>
                        setPlayers((current) => current.map((value, i) => (i === index ? event.target.value : value)))
                      }
                    />
                  </div>
                ))}
                <button type="submit" className="btn lg block">
                  <Icon icon={faUserPlus} />
                  {t('contest_add_team')}
                </button>
                <p className="hint">{t('add_team_hint')}</p>
                </div>
              </form>
            </div>
          )
        )}
      </div>
    </div>
  )
}
