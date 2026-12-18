import { useState } from 'react'
import { MAX_TERRAINS, type ContestState } from '@engine/index'
import { faLocationDot, faMinus, faPen, faPlus } from '@fortawesome/free-solid-svg-icons'
import { t } from '@shared/i18n'
import { track } from '../lib/analytics'
import { upsertContest } from '../lib/contests'
import { DialogFrame, useDialogs } from '../lib/dialogs'
import { Icon } from './ui'

/** « Combien de terrains ? » : un nombre à régler avec − et +, ou aucun terrain. */
function TerrainsDialog({ initial, onSubmit, close }: { initial: number; onSubmit: (count: number) => void; close: () => void }) {
  const [count, setCount] = useState(initial > 0 ? initial : 8)
  const clamp = (value: number) => Math.min(MAX_TERRAINS, Math.max(1, Math.round(value) || 1))
  const submit = (value: number) => {
    close()
    if (value !== initial) onSubmit(value)
  }
  return (
    <DialogFrame
      type="primary"
      icon={faLocationDot}
      title={t('terrains_dialog_title')}
      messages={[t('terrains_dialog_message')]}
      buttons={[
        ...(initial > 0 ? [{ label: t('terrains_none'), style: 'flat' as const }] : []),
        { label: t('cancel'), style: 'flat' as const },
        { label: t('terrains_save'), style: 'success' as const }
      ]}
      onDismiss={close}
      onButton={(index) => {
        const offset = initial > 0 ? 1 : 0
        if (initial > 0 && index === 0) submit(0)
        else if (index === offset) close()
        else submit(count)
      }}
    >
      <div className="terrain-stepper">
        <button
          type="button"
          className="stepper-button"
          aria-label={t('terrains_less')}
          disabled={count <= 1}
          onClick={() => setCount(clamp(count - 1))}
        >
          <Icon icon={faMinus} />
        </button>
        <label className="stepper-value">
          <input
            type="number"
            min={1}
            max={MAX_TERRAINS}
            value={count}
            aria-label={t('terrains_count_label')}
            onChange={(event) => setCount(clamp(Number(event.target.value)))}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submit(count)
            }}
          />
          <span>{t(count > 1 ? 'terrains_unit_many' : 'terrains_unit_one')}</span>
        </label>
        <button
          type="button"
          className="stepper-button"
          aria-label={t('terrains_more')}
          disabled={count >= MAX_TERRAINS}
          onClick={() => setCount(clamp(count + 1))}
        >
          <Icon icon={faPlus} />
        </button>
      </div>
    </DialogFrame>
  )
}

/** Compteur « Terrains » de l'en-tête du concours : un clic pour régler le nombre de terrains. */
export function TerrainsStat({ state }: { state: ContestState }) {
  const dialogs = useDialogs()
  const finished = state.status === 'FINISH'
  const open = () =>
    dialogs.open((close) => (
      <TerrainsDialog
        initial={state.terrains}
        close={close}
        onSubmit={async (count) => {
          const file = dialogs.check(await window.pm.dispatch(state.id, { type: 'setTerrains', count }))
          if (!file) return
          track('terrains_set', { terrains: count })
          upsertContest(file)
        }}
      />
    ))
  return (
    <button type="button" className="stat stat-button" disabled={finished} onClick={open}>
      <span className="stat-value">{state.terrains > 0 ? state.terrains : '–'}</span>
      <span className="stat-label">
        {t('stat_terrains')}
        {!finished && <Icon icon={faPen} />}
      </span>
    </button>
  )
}
