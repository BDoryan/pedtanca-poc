import { useState } from 'react'
import posthog from 'posthog-js'
import { MAX_SIMULATED_TEAMS, newSeed, type ContestState } from '@engine/index'
import { t } from '@shared/i18n'
import { upsertContest } from '../lib/contests'
import { DialogFrame, useDialogs } from '../lib/dialogs'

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

/** Simulation : inscrit des équipes fictives pour essayer le logiciel (avant le démarrage). */
export function useSimulation(state: ContestState): () => void {
  const dialogs = useDialogs()
  return () => {
    dialogs.open((close) => (
      <SimulationDialog
        close={close}
        onSubmit={async (count) => {
          const file = dialogs.check(await window.pm.dispatch(state.id, { type: 'simulate', count, seed: newSeed() }))
          if (file) {
            upsertContest(file)
            posthog.capture('contest_teams_simulated', { contest_id: state.id, team_count: count })
          }
        }}
      />
    ))
  }
}
