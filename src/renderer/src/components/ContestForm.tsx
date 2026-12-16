import { useState } from 'react'
import {
  COMPOSITION_FORMATIONS,
  COURSE_COMPOSITIONS,
  COURSES,
  DEFAULT_CONFIGURATION,
  DISCIPLINES,
  isCompositionAvailable,
  isCourseAvailable,
  LABELS,
  type ContestConfiguration,
  type ContestFile
} from '@engine/index'
import { t } from '@shared/i18n'
import { upsertContest } from '../lib/contests'
import { useDialogs } from '../lib/dialogs'

const STEP_SUBTITLES = [
  'contest_create_subtitle_step_one',
  'contest_create_subtitle_step_two',
  'contest_create_subtitle_step_three',
  'contest_create_subtitle_step_four'
]
const LAST_STEP = 4

interface ChoiceProps<T extends string> {
  label: string
  value: T
  options: readonly T[]
  labels: Record<T, readonly [string, string]>
  isAvailable?: (option: T) => boolean
  onChange: (value: T) => void
}

/** Liste déroulante et description de l'option choisie ; les options hors v1 restent visibles mais grisées. */
function Choice<T extends string>({ label, value, options, labels, isAvailable = () => true, onChange }: ChoiceProps<T>) {
  return (
    <div className="choice">
      <select className="pm-select" aria-label={label} value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => {
          const available = isAvailable(option)
          return (
            <option key={option} value={option} disabled={!available}>
              {t(labels[option][0])}
              {available ? '' : ` — ${t('option_unavailable')}`}
            </option>
          )
        })}
      </select>
      <div className="description">{t(labels[value][1])}</div>
    </div>
  )
}

/** Assistant de création en 4 étapes (ContestForm). */
export function ContestForm({ onCreated }: { onCreated: (file: ContestFile) => void }) {
  const dialogs = useDialogs()
  const [step, setStep] = useState(1)
  const [name, setName] = useState('')
  const [configuration, setConfiguration] = useState<ContestConfiguration>(DEFAULT_CONFIGURATION)
  const [busy, setBusy] = useState(false)

  const update = (change: Partial<ContestConfiguration>) => setConfiguration((current) => ({ ...current, ...change }))
  const named = name.trim().length > 0

  const next = async () => {
    if (!named) return
    if (step < LAST_STEP) {
      setStep(step + 1)
      return
    }
    setBusy(true)
    const file = dialogs.check(await window.pm.createContest(name.trim(), configuration), t('add_contest_failed_title'))
    setBusy(false)
    if (file) {
      upsertContest(file)
      onCreated(file)
    }
  }

  return (
    <form
      className="add-contest-form"
      onSubmit={(event) => {
        event.preventDefault()
        void next()
      }}
    >
      <div className="steps" aria-hidden="true">
        {[1, 2, 3, 4].map((index) => (
          <span key={index} className={index <= step ? 'done' : ''} />
        ))}
      </div>
      <h1 className={`title${step > 1 ? ' named' : ''}`}>{step > 1 ? name.trim() : t('contest_form_title')}</h1>
      <p className="subtitle">{t(STEP_SUBTITLES[step - 1] ?? '')}</p>

      {step === 1 && (
        <>
          <input
            className="pm-textfield name-field"
            placeholder={t('contest_form_contest_name')}
            aria-label={t('contest_form_contest_name')}
            maxLength={200}
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <Choice
            label={t('select_discipline')}
            value={configuration.discipline}
            options={DISCIPLINES}
            labels={LABELS.discipline}
            onChange={(discipline) => update({ discipline })}
          />
        </>
      )}

      {step === 2 && (
        <Choice
          label={t('select_course')}
          value={configuration.course}
          options={COURSES}
          labels={LABELS.course}
          isAvailable={isCourseAvailable}
          onChange={(course) => update({ course })}
        />
      )}

      {step === 3 && (
        <Choice
          label={t('select_composition')}
          value={configuration.composition}
          options={COURSE_COMPOSITIONS[configuration.course]}
          labels={LABELS.composition}
          isAvailable={isCompositionAvailable}
          onChange={(composition) => update({ composition })}
        />
      )}

      {step === 4 && (
        <Choice
          label={t('select_formation')}
          value={configuration.formation}
          options={COMPOSITION_FORMATIONS[configuration.composition]}
          labels={LABELS.formation}
          onChange={(formation) => update({ formation })}
        />
      )}

      <div className="buttons">
        {step > 1 && (
          <button type="button" className="pm-button danger" onClick={() => setStep(step - 1)}>
            {t('back')}
          </button>
        )}
        <button type="submit" className="pm-button success" disabled={!named || busy}>
          {step < LAST_STEP ? t('next') : t('contest_form_create_button')}
        </button>
      </div>
    </form>
  )
}
