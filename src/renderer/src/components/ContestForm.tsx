import { useState } from 'react'
import posthog from 'posthog-js'
import { faCheck, faChevronLeft, faChevronRight, faCircleInfo, faUser } from '@fortawesome/free-solid-svg-icons'
import {
  AVAILABLE_COURSES,
  COMPOSITION_FORMATIONS,
  COURSE_COMPOSITIONS,
  DEFAULT_CONFIGURATION,
  DISCIPLINES,
  FORMATION_SIZE,
  isCompositionAvailable,
  isCourseAvailable,
  LABELS,
  type ContestConfiguration,
  type ContestFile,
  type Formation
} from '@engine/index'
import { t } from '@shared/i18n'
import { upsertContest } from '../lib/contests'
import { useDialogs } from '../lib/dialogs'
import { Icon } from './ui'

const STEPS = [
  { label: 'step_name', subtitle: 'contest_create_subtitle_step_one' },
  { label: 'step_course', subtitle: 'contest_create_subtitle_step_two' },
  { label: 'step_composition', subtitle: 'contest_create_subtitle_step_three' },
  { label: 'step_formation', subtitle: 'contest_create_subtitle_step_four' }
]
const LAST_STEP = STEPS.length

interface ChoicesProps<T extends string> {
  name: string
  label: string
  value: T
  options: readonly T[]
  labels: Record<T, readonly [string, string]>
  columns: 2 | 3
  isAvailable?: (option: T) => boolean
  extra?: (option: T) => React.ReactNode
  onChange: (value: T) => void
}

/**
 * Cartes de choix : toutes les options sont visibles, celles qui ne sont pas encore
 * disponibles sont grisées, et la description de l'option retenue s'affiche en dessous.
 */
function Choices<T extends string>({ name, label, value, options, labels, columns, isAvailable = () => true, extra, onChange }: ChoicesProps<T>) {
  return (
    <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <legend className="form-label" style={{ marginBottom: 10 }}>
        {label}
      </legend>
      <div className={`choices cols-${columns}`}>
        {options.map((option) => {
          const available = isAvailable(option)
          return (
            <label key={option} className="choice-card">
              <input
                type="radio"
                name={name}
                value={option}
                checked={option === value}
                disabled={!available}
                onChange={() => onChange(option)}
              />
              <span className="choice-text">
                {t(labels[option][0])}
                {extra?.(option)}
                {!available && <span className="badge neutral soon">{t('option_unavailable')}</span>}
              </span>
            </label>
          )
        })}
      </div>
      <div className="choice-description" aria-live="polite">
        <Icon icon={faCircleInfo} size={19} />
        <span>{t(labels[value][1])}</span>
      </div>
    </fieldset>
  )
}

function FormationPlayers({ formation }: { formation: Formation }) {
  const count = FORMATION_SIZE[formation]
  return (
    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, fontWeight: 400 }}>
      <span className="players" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <Icon key={index} icon={faUser} />
        ))}
      </span>
      <span className="text-muted" style={{ fontSize: 15 }}>
        {t('formation_players', { count })}
      </span>
    </span>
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
      posthog.capture('contest_created', {
        contest_id: file.id,
        discipline: configuration.discipline,
        course: configuration.course,
        composition: configuration.composition,
        formation: configuration.formation
      })
      onCreated(file)
    }
  }

  return (
    <div className="wizard">
      <form
        className="wizard-card card"
        onSubmit={(event) => {
          event.preventDefault()
          void next()
        }}
      >
        <ol className="stepper" aria-label={t('contest_form_title')}>
          {STEPS.map((entry, index) => {
            const number = index + 1
            const status = number < step ? 'done' : number === step ? 'current' : ''
            return (
              <li key={entry.label} className={status} aria-current={number === step ? 'step' : undefined}>
                <span className="step-mark">{number < step ? <Icon icon={faCheck} /> : number}</span>
                {t(entry.label)}
              </li>
            )
          })}
        </ol>

        <div className="wizard-head">
          <h1>{step > 1 ? name.trim() : t('contest_form_title')}</h1>
          <p>{t(STEPS[step - 1]?.subtitle ?? '')}</p>
        </div>

        {step === 1 && (
          <>
            <div className="field">
              <label className="form-label" htmlFor="contest-name">{t('contest_form_contest_name')}</label>
              <input
                id="contest-name"
                className="form-control lg"
                maxLength={200}
                autoFocus
                autoComplete="off"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <Choices
              name="discipline"
              label={t('discipline')}
              value={configuration.discipline}
              options={DISCIPLINES}
              labels={LABELS.discipline}
              columns={3}
              onChange={(discipline) => update({ discipline })}
            />
          </>
        )}

        {step === 2 && (
          <Choices
            name="course"
            label={t('select_course')}
            value={configuration.course}
            // Seuls les déroulements disponibles sont proposés ; les autres reviendront avec leur prise en charge.
            options={AVAILABLE_COURSES}
            labels={LABELS.course}
            columns={2}
            isAvailable={isCourseAvailable}
            onChange={(course) => update({ course })}
          />
        )}

        {step === 3 && (
          <Choices
            name="composition"
            label={t('select_composition')}
            value={configuration.composition}
            options={COURSE_COMPOSITIONS[configuration.course]}
            labels={LABELS.composition}
            columns={3}
            isAvailable={isCompositionAvailable}
            onChange={(composition) => update({ composition })}
          />
        )}

        {step === 4 && (
          <Choices
            name="formation"
            label={t('select_formation')}
            value={configuration.formation}
            options={COMPOSITION_FORMATIONS[configuration.composition]}
            labels={LABELS.formation}
            columns={3}
            extra={(formation) => <FormationPlayers formation={formation} />}
            onChange={(formation) => update({ formation })}
          />
        )}

        <div className="wizard-actions">
          {step > 1 ? (
            <button type="button" className="btn outline-secondary lg" onClick={() => setStep(step - 1)}>
              <Icon icon={faChevronLeft} />
              {t('back')}
            </button>
          ) : (
            <span />
          )}
          {step < LAST_STEP ? (
            <button type="submit" className="btn lg" disabled={!named}>
              {t('next')}
              <Icon icon={faChevronRight} />
            </button>
          ) : (
            <button type="submit" className="btn lg" disabled={!named || busy}>
              <Icon icon={faCheck} />
              {t('contest_form_create_button')}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
