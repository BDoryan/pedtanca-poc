import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import { faCircleCheck, faCircleInfo, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { t } from '@shared/i18n'
import type { Result } from '@shared/api'
import { Icon } from '../components/ui'

/** Couleur du dialogue, comme dans l'ancienne version (dialog-danger, dialog-success…). */
export type DialogType = 'danger' | 'success' | 'warning' | 'primary'
/** Style d'un bouton : rouge, vert, or, bordeaux, neutre, case de score, ou grande tuile de choix. */
export type ButtonStyle = 'error' | 'success' | 'warning' | 'info' | 'score' | 'choice' | 'flat'

export interface DialogButton {
  label: string
  style?: ButtonStyle
  /** Icône d'une tuile de choix. */
  icon?: IconDefinition
  /** Précision courte sous le libellé d'une tuile de choix. */
  caption?: string
}

interface DialogFrameProps {
  type: DialogType
  title: string
  messages?: string[]
  children?: ReactNode
  buttons: DialogButton[]
  onButton: (index: number) => void
  onDismiss: () => void
  /** Icône d'en-tête à la place de celle du type. */
  icon?: IconDefinition
  /** Dialogue élargi. */
  wide?: boolean
}

const BUTTON_CLASSES: Record<ButtonStyle, string> = {
  error: 'btn danger',
  success: 'btn success',
  warning: 'btn warning',
  info: 'btn',
  flat: 'btn outline-secondary',
  score: 'score-button',
  choice: 'choice-tile'
}

const ICONS: Record<DialogType, ReactNode> = {
  danger: <Icon icon={faTriangleExclamation} />,
  warning: <Icon icon={faTriangleExclamation} />,
  success: <Icon icon={faCircleCheck} />,
  primary: <Icon icon={faCircleInfo} />
}

export function DialogFrame({ type, title, messages = [], children, buttons, onButton, onDismiss, icon, wide = false }: DialogFrameProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const first = ref.current?.querySelector<HTMLElement>('input, .score-button, .choice-tile, .dialog-actions button')
    ;(first ?? ref.current)?.focus()
    return () => previous?.focus?.()
  }, [])

  const indexed = buttons.map((button, index) => ({ button, index }))
  const scores = indexed.filter(({ button }) => button.style === 'score')
  const choices = indexed.filter(({ button }) => button.style === 'choice')
  const actions = indexed.filter(({ button }) => button.style !== 'score' && button.style !== 'choice')

  return (
    <div
      className="dialog-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onDismiss()
      }}
    >
      <div
        ref={ref}
        className={`dialog ${type}${wide || scores.length > 0 ? ' wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            onDismiss()
          }
        }}
      >
        <div className="dialog-header">
          <span className="dialog-icon" aria-hidden="true">
            {icon ? <Icon icon={icon} /> : ICONS[type]}
          </span>
          <h2 className="dialog-title">{title}</h2>
        </div>
        <div className="dialog-body">
          {messages.flatMap((message) => message.split('<br>')).map((line, index) => (
            <p key={index}>{line}</p>
          ))}
          {children}
          {scores.length > 0 && (
            <div className="score-grid" style={{ gridTemplateColumns: `repeat(${scores.length}, minmax(0, 1fr))` }}>
              {scores.map(({ button, index }) => (
                <button key={index} type="button" className="score-button" onClick={() => onButton(index)}>
                  {button.label}
                </button>
              ))}
            </div>
          )}
          {choices.length > 0 && (
            <div className="choice-tiles" style={{ gridTemplateColumns: `repeat(${choices.length}, minmax(0, 1fr))` }}>
              {choices.map(({ button, index }) => (
                <button key={index} type="button" className="choice-tile" onClick={() => onButton(index)}>
                  {button.icon && (
                    <span className="choice-tile-icon">
                      <Icon icon={button.icon} />
                    </span>
                  )}
                  <span className="choice-tile-label">{button.label}</span>
                  {button.caption && <span className="choice-tile-caption">{button.caption}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="dialog-actions">
          {actions.map(({ button, index }) => (
            <button key={index} type="button" className={BUTTON_CLASSES[button.style ?? 'flat']} onClick={() => onButton(index)}>
              {button.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

type Renderer = (close: () => void) => ReactNode

interface DialogApi {
  /** Ouvre un dialogue personnalisé. */
  open(render: Renderer): void
  /** Message simple ; renvoie l'index du bouton choisi, ou -1 si le dialogue est fermé. */
  message(type: DialogType, title: string, messages: string[], buttons?: DialogButton[]): Promise<number>
  /** Demande de confirmation Oui / Non. */
  confirm(type: DialogType, title: string, messages: string[]): Promise<boolean>
  /** Affiche l'erreur d'un appel au processus principal ; renvoie la valeur en cas de succès. */
  check<T>(result: Result<T>, title?: string): T | undefined
}

const DialogContext = createContext<DialogApi | null>(null)

export function DialogProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<{ id: number; render: Renderer }[]>([])
  const counter = useRef(0)

  const open = useCallback((render: Renderer) => {
    const id = ++counter.current
    setStack((current) => [...current, { id, render }])
  }, [])

  const api = useMemo<DialogApi>(() => {
    const message: DialogApi['message'] = (type, title, messages, buttons = [{ label: t('okay'), style: 'info' }]) =>
      new Promise((resolve) => {
        open((close) => (
          <DialogFrame
            type={type}
            title={title}
            messages={messages}
            buttons={buttons}
            onButton={(index) => {
              close()
              resolve(index)
            }}
            onDismiss={() => {
              close()
              resolve(-1)
            }}
          />
        ))
      })
    return {
      open,
      message,
      confirm: async (type, title, messages) =>
        (await message(type, title, messages, [
          { label: t('yes'), style: type === 'danger' ? 'error' : 'success' },
          { label: t('no'), style: 'flat' }
        ])) === 0,
      check: (result, title) => {
        if (result.ok) return result.value
        void message('danger', title ?? t('action_failed_title'), [t(result.error.key, result.error.params)])
        return undefined
      }
    }
  }, [open])

  return (
    <DialogContext.Provider value={api}>
      {children}
      {stack.map((entry) => (
        <DialogSlot
          key={entry.id}
          render={entry.render}
          close={() => setStack((current) => current.filter((item) => item.id !== entry.id))}
        />
      ))}
    </DialogContext.Provider>
  )
}

function DialogSlot({ render, close }: { render: Renderer; close: () => void }) {
  return <>{render(close)}</>
}

export function useDialogs(): DialogApi {
  const api = useContext(DialogContext)
  if (!api) throw new Error('DialogProvider manquant')
  return api
}
