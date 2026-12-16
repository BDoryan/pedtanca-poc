import { useEffect, useMemo, useRef, useState } from 'react'
import {
  currentPartyOf,
  displayedTeams,
  FORMATION_SIZE,
  isEditable,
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
import { PartyBox } from './PartyBox'
import { TeamCard } from './TeamCard'

const MAX_PLAYERS = 3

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
      buttons={[{ label: t('continue'), style: 'success' }, { label: t('cancel'), style: 'error' }]}
      onDismiss={close}
      onButton={(index) => {
        if (index === 0 && !valid) return
        close()
        if (index === 0) onSubmit(count)
      }}
    >
      <input
        className="pm-textfield dialog-textfield"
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
      <h1 className="contest-title">{state.name.toUpperCase()}</h1>

      <div className="team-list scroll">
        <div className="informations">
          <span>{t('contest_informations_number_of_players', { number: playerCount(state) })}</span>
          <span>{t('contest_informations_number_of_teams', { number: state.teams.length })}</span>
          <span>{t('contest_informations_number_of_parties', { number: partiesInProgress(state).length })}</span>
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
      </div>

      <div className="center">
        <div className="search-pane">
          <input
            className="pm-textfield search-textfield"
            type="search"
            placeholder={t('contest_container_search_field_prompt_text')}
            aria-label={t('contest_container_search_field_prompt_text')}
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          {editable ? (
            <button type="button" className="pm-button warning big" onClick={simulate}>
              {t('simulate_teams')}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="pm-button big"
                onClick={() => void window.pm.openPublicWindow(state.id, 'parties')}
              >
                {t('contest_show_parties_started')}
              </button>
              <button
                type="button"
                className="pm-button big"
                onClick={() => void window.pm.openPublicWindow(state.id, 'ranking')}
              >
                {t('contest_show_ranking')}
              </button>
            </>
          )}
          {state.status === 'START' && (
            <button type="button" className="pm-button danger big" onClick={() => void finish()}>
              {t('stop_contest')}
            </button>
          )}
        </div>

        {selectedParty ? (
          <div className="selected-party">
            <PartyBox state={state} party={selectedParty} />
            <div className="teams">
              {[selectedParty.teamA, selectedParty.teamB].map((id) => {
                const team = state.teams.find((candidate) => candidate.id === id)
                return team ? <TeamCard key={id} state={state} team={team} /> : null
              })}
            </div>
          </div>
        ) : (
          editable && (
            <form
              className="add-team"
              onSubmit={(event) => {
                event.preventDefault()
                void addTeam()
              }}
            >
              {Array.from({ length: MAX_PLAYERS }, (_, index) => (
                <input
                  key={index}
                  ref={index === 0 ? firstField : undefined}
                  className="pm-textfield"
                  placeholder={t('player_number', { number: index + 1 })}
                  aria-label={t('player_number', { number: index + 1 })}
                  disabled={index >= size}
                  maxLength={100}
                  value={index < size ? players[index] : ''}
                  onChange={(event) =>
                    setPlayers((current) => current.map((value, i) => (i === index ? event.target.value : value)))
                  }
                />
              ))}
              <button type="submit" className="pm-button success add-team-button">
                {t('contest_add_team')}
              </button>
            </form>
          )
        )}
      </div>
    </div>
  )
}
