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
import { t } from '@shared/i18n'
import type { Result } from '@shared/api'

/** Couleur du dialogue, comme dans l'ancienne version (dialog-danger, dialog-success…). */
export type DialogType = 'danger' | 'success' | 'warning' | 'primary'
/** Style d'un bouton (dialog-button-error, -success, -warning, -info, ou plat). */
export type ButtonStyle = 'error' | 'success' | 'warning' | 'info' | 'score' | 'flat'

export interface DialogButton {
  label: string
  style?: ButtonStyle
}

interface DialogFrameProps {
  type: DialogType
  title: string
  messages?: string[]
  children?: ReactNode
  buttons: DialogButton[]
  onButton: (index: number) => void
  onDismiss: () => void
}

export function DialogFrame({ type, title, messages = [], children, buttons, onButton, onDismiss }: DialogFrameProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const first = ref.current?.querySelector<HTMLElement>('input, .dialog-actions button')
    ;(first ?? ref.current)?.focus()
    return () => previous?.focus?.()
  }, [])

  return (
    <div
      className="dialog-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onDismiss()
      }}
    >
      <div
        ref={ref}
        className={`dialog ${type}`}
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
        <h2 className="dialog-title">{title}</h2>
        <div className="dialog-body">
          {messages.flatMap((message) => message.split('<br>')).map((line, index) => (
            <p key={index}>{line}</p>
          ))}
          {children}
        </div>
        <div className="dialog-actions">
          {buttons.map((button, index) => (
            <button
              key={index}
              type="button"
              className={`pm-button ${button.style && button.style !== 'flat' ? `dialog-button-${button.style}` : ''}`}
              onClick={() => onButton(index)}
            >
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
    const message: DialogApi['message'] = (type, title, messages, buttons = [{ label: t('okay') }]) =>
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
          { label: t('no') }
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
